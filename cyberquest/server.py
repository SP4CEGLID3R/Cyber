"""Serwer FastAPI aplikacji Cyber Quest."""
from __future__ import annotations

import json
import os
import re
import platform
import random
import sys
from contextlib import contextmanager
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

from fastapi import Body, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles

from . import autostart, gitops, importer, logic, netaccess, timer
from .migrations import migrate_plan
from . import course as course_mod
from . import mastery as mastery_mod
from . import lessons as lessons_mod
from . import questions as questions_mod
from . import reference as reference_mod
from . import sleep as sleep_mod
from . import srs
from .plan_gen import (DAY_TYPES, STAGE_COLORS, STEP_TYPES, TOPIC_IDEAS, WEEKDAY_LABELS, generate_plan, step_hint,
                       template_day, template_week)
from .storage import Store
from .vault import TEMPLATES, Vault, VaultError

APP_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = APP_DIR / "static"
QUIZ_PROMPT = "Odpytaj mnie z tych notatek: 5 pytań, po jednym, czekaj na moją odpowiedź."
QUIZ_MAX_CHARS = 60000


class App:
    def __init__(self, base_dir: Path, data_dir: Path | None = None, rng: random.Random | None = None,
                 clock=None):
        self.base_dir = Path(base_dir)
        self.store = Store(data_dir or self.base_dir / "data")
        self.rng = rng or random.Random()
        self.clock = clock or logic.now_local
        self.store.backup()
        self.lock = self.store.lock
        # utwórz pliki, jeśli ich nie ma
        self.plan
        self.progress
        self.timelog
        self.settings
        # migracja planu do bieżącej wersji (kopia zapasowa jest już zrobiona)
        self.notices: list[str] = migrate_plan(self.plan)
        if self.notices:
            self.save("plan.json")

    # ------------------------------------------------------------ dane ----
    @property
    def plan(self) -> dict:
        return self.store.read("plan.json", generate_plan)

    @property
    def progress(self) -> dict:
        return logic.ensure_progress(self.store.read("progress.json", logic.empty_progress))

    @property
    def timelog(self) -> dict:
        tl = self.store.read("time_log.json", logic.empty_timelog)
        tl.setdefault("entries", [])
        tl.setdefault("active", None)
        return tl

    @property
    def settings(self) -> dict:
        return logic.ensure_settings(self.store.read("settings.json", logic.default_settings))

    def save(self, *names: str) -> None:
        objs = {"plan.json": self.plan, "progress.json": self.progress, "time_log.json": self.timelog,
                "settings.json": self.settings}
        for n in names:
            self.store.write(n, objs[n])

    def vault(self) -> Vault:
        v = Vault(self.settings.get("vault_path") or "./vault", self.base_dir)
        v.ensure()
        return v

    def now(self) -> datetime:
        return self.clock()

    # ------------------------------------------------------- grywalizacja ----
    def _xp(self) -> int:
        return logic.xp_breakdown(self.plan, self.progress, self.timelog)["total"]

    @contextmanager
    def mutation(self):
        with self.lock:
            before_xp = self._xp()
            before_level = logic.level_info(before_xp)["level"]
            ctx: dict[str, Any] = {"events": {}}
            try:
                yield ctx
            except BaseException:
                self.store.invalidate()  # wycofaj niezapisane zmiany w pamięci
                raise
            new_badges = logic.update_badges(self.plan, self.progress, self.timelog, self.settings, self.now())
            if new_badges:
                self.save("progress.json")
            after_xp = self._xp()
            lvl = logic.level_info(after_xp)
            ctx["events"].update({
                "xp_gain": after_xp - before_xp,
                "level_up": lvl if lvl["level"] > before_level else None,
                "new_badges": new_badges,
            })

    def summary(self) -> dict:
        xp = logic.xp_breakdown(self.plan, self.progress, self.timelog)
        td = logic.today_day(self.plan, self.progress)
        return {
            "xp": xp["total"], "level": logic.level_info(xp["total"]),
            "streak": logic.streak_info(self.progress, self.timelog, self.settings, self.now().date()),
            "paused": bool(self.settings.get("paused")),
            "next_step": logic.next_step_banner(self.progress),
            "today_id": td[2]["id"] if td else None,
            "stage_color": (td[0].get("color") or "") if td else "",
            "stage_num": td[0].get("num") if td else None,
            "badges": len(self.progress.get("badges", {})), "badges_total": len(logic.BADGES),
            "reviews": self.review_counts(),
            "timer": timer.view(self.timelog, self.plan, self.now()),
            "settings": self.settings,
        }

    # -------------------------------------------------------- powtórki ----
    def new_card_candidates(self, week_id: str | None = None) -> list[tuple[dict, dict, dict, dict]]:
        """Pytania z ukończonych lekcji, które nie są jeszcze w powtórkach: [(pytanie, etap, tydzień, dzień)]."""
        cards = self.progress.get("srs", {})
        done = self.progress.get("days_done", {})
        out = []
        for stage, week, day in logic.iter_days(self.plan):
            if day["id"] not in done or (week_id and week["id"] != week_id):
                continue
            lesson = lessons_mod.lesson_for_day(day, week)
            for q in questions_mod.build(lesson, day.get("steps", []), day["id"]):
                if q["kind"] != "note" and q["id"] not in cards:
                    out.append((q, stage, week, day))
        return out

    def new_cards_left(self) -> int:
        limit = int(self.settings.get("new_cards_per_day", srs.DEFAULT_NEW_PER_DAY))
        return max(0, limit - srs.new_introduced_today(self.progress, self.now()))

    def review_counts(self) -> dict:
        try:
            due = len(srs.due_cards(self.progress, self.now()))
            new = min(self.new_cards_left(), len(self.new_card_candidates())) if self.progress.get("days_done") else 0
        except Exception:  # licznik w nagłówku nie może zepsuć reszty aplikacji
            return {"due": 0, "new": 0}
        return {"due": due, "new": new}

    def respond(self, ctx: dict | None = None, **extra) -> dict:
        out = {"ok": True, **extra, "summary": self.summary()}
        if ctx is not None:
            out["events"] = ctx["events"]
        return out

    # ------------------------------------------------------------- dni ----
    def day_payload(self, stage: dict, week: dict, day: dict) -> dict:
        prog = self.progress
        sd = prog.get("steps_done", {})
        lesson = lessons_mod.lesson_for_day(day, week)
        step_items = lessons_mod.match_sections(lesson, day.get("steps", [])) if lesson else {}
        step_hints: dict[str, list] = {}  # podpowiedzi labu: kierunek → narzędzie → komenda → rozwiązanie
        for hnt in (lesson or {}).get("hints", []):
            sid = questions_mod.step_for_label(hnt["label"], day.get("steps", []))
            if sid:
                step_hints.setdefault(sid, []).extend(hnt["levels"])
        steps = []
        for s in day.get("steps", []):
            items = step_items.get(s["id"], [])
            hint = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", items[0]).replace("`", "") if items else \
                step_hint(day.get("type", ""), week.get("title", ""), s)
            steps.append({**s, "done": s["id"] in sd, "hint": hint[:220], "lesson": items,
                          "hints": step_hints.get(s["id"], []), "loot": prog.get("loot", {}).get(s["id"])})
        all_days = [d for _, _, d in logic.iter_days(self.plan)]
        index = next((i for i, d in enumerate(all_days) if d["id"] == day["id"]), 0)
        return {
            "stage": {k: stage.get(k) for k in ("id", "num", "title", "color", "boss")},
            "week": {"id": week["id"], "num": week.get("num"), "title": week.get("title"), "can_do": week.get("can_do", ""),
                     "days": [{"id": d["id"], "weekday": d.get("weekday"), "type": d.get("type"), "title": d.get("title"),
                               "done": d["id"] in prog["days_done"]} for d in week.get("days", [])]},
            "lesson": lesson,
            "day": {**{k: v for k, v in day.items() if k not in ("steps", "lesson_md")}, "steps": steps,
                    "done": day["id"] in prog["days_done"],
                    "weekday_label": WEEKDAY_LABELS.get(day.get("weekday"), ""),
                    "minutes": sum(s.get("minutes", 0) for s in day.get("steps", [])),
                    "lesson_pos": prog.get("lesson_pos", {}).get(day["id"])},
            "type_meta": DAY_TYPES.get(day.get("type"), {"label": "", "icon": "📌", "color": "#888"}),
            "materials": list(stage.get("materials", [])),
            "always_materials": list(self.plan.get("always_materials", [])),
            "position": {"index": index + 1, "total": len(all_days)},
            "questions": questions_mod.build(lesson, day.get("steps", []), day["id"]),
        }


def create_app(base_dir: Path | None = None, data_dir: Path | None = None, rng: random.Random | None = None,
               clock=None) -> FastAPI:
    base_dir = Path(base_dir or APP_DIR)
    A = App(base_dir, data_dir, rng, clock)
    api = FastAPI(title="Cyber Quest", docs_url=None, redoc_url=None)
    api.state.cq = A
    api.state.port = int(A.settings.get("port") or 8765)

    @api.middleware("http")
    async def _guard(request: Request, call_next):
        """Tylko adresy lokalne i Tailscale; zmiany danych tylko z tej aplikacji (patrz netaccess)."""
        why = netaccess.check_request(request.method, {k.lower(): v for k, v in request.headers.items()},
                                      A.settings.get("allowed_hosts") or [], netaccess.own_ts_name)
        if why:
            return JSONResponse({"detail": why}, status_code=403)
        return await call_next(request)

    @api.exception_handler(VaultError)
    async def _vault_err(_: Request, exc: VaultError):
        return JSONResponse({"detail": str(exc)}, status_code=400)

    @api.exception_handler(timer.TimerError)
    async def _timer_err(_: Request, exc: timer.TimerError):
        return JSONResponse({"detail": str(exc)}, status_code=400)

    @api.exception_handler(importer.ImportError_)
    async def _imp_err(_: Request, exc: importer.ImportError_):
        return JSONResponse({"detail": str(exc)}, status_code=400)

    @api.exception_handler(gitops.GitError)
    async def _git_err(_: Request, exc: gitops.GitError):
        return JSONResponse({"detail": str(exc)}, status_code=400)

    # --------------------------------------------------------- ogólne ----
    @api.get("/api/ping")
    def ping():
        return {"app": "cyber-quest"}

    @api.get("/api/summary")
    def get_summary():
        with A.lock:
            out = A.summary()
            out["notices"], A.notices = A.notices, []
            return out

    @api.get("/api/meta")
    def meta():
        return {"day_types": DAY_TYPES, "step_types": STEP_TYPES, "stage_colors": STAGE_COLORS,
                "topic_ideas": TOPIC_IDEAS, "weekday_labels": WEEKDAY_LABELS,
                "templates": {k: v["label"] for k, v in TEMPLATES.items()},
                "level_titles": logic.LEVEL_TITLES, "platform": platform.system(),
                "certs": [{k: c[k] for k in ("id", "name", "week")} for c in course_mod.CERTS]}

    @api.get("/api/today")
    def get_today():
        with A.lock:
            td = logic.today_day(A.plan, A.progress)
            summ = A.summary()
            home = course_mod.home(A.plan, A.progress, A.timelog, A.settings, A.now(), summ["reviews"], _sleep_state(A.now()))
            return {"today": A.day_payload(*td) if td else None, "summary": summ, "home": home}

    @api.get("/api/course")
    def get_course():
        """Kurs: etapy → tygodnie → lekcje ze statusem, utrwaleniem i mapą umiejętności."""
        with A.lock:
            td = logic.today_day(A.plan, A.progress)
            out = course_mod.course(A.plan, A.progress, td[2]["id"] if td else None)
            p = course_mod.pace(A.plan, A.progress, A.now().date())
            out["pace"] = p
            out["certs"] = course_mod.certs(A.plan, A.progress, A.settings, A.now().date(), p)
            out["market"] = course_mod.META
            return out

    @api.get("/api/day/{day_id}")
    def get_day(day_id: str):
        with A.lock:
            found = logic.find_day(A.plan, day_id)
            if not found:
                raise HTTPException(404, "Nie ma takiego dnia")
            return A.day_payload(*found)

    # ----------------------------------------------------------- plan ----
    @api.get("/api/plan")
    def get_plan():
        with A.lock:
            p = A.progress
            return {"plan": A.plan, "done": {"steps": list(p["steps_done"]), "days": list(p["days_done"]),
                                             "exam": list(p["exam_done"]), "bosses": list(p["bosses_defeated"])}}

    @api.put("/api/plan")
    def put_plan(payload: dict = Body(...)):
        plan = payload.get("plan")
        importer.validate_plan(plan)
        with A.mutation() as ctx:
            A.store.write("plan.json", plan)
            logic.cleanup_progress(plan, A.progress)
            A.save("progress.json")
        return A.respond(ctx)

    @api.get("/api/plan/template-week")
    def tpl_week(num: int = 1, topic: str = "Nowy temat"):
        return template_week(num, topic)

    @api.get("/api/plan/template-day")
    def tpl_day(weekday: str = "pon", type: str = "lab", topic: str = ""):
        if type not in DAY_TYPES:
            raise HTTPException(400, "Nieznany typ dnia")
        return template_day(weekday, type, topic)

    @api.get("/api/hints")
    def hints(day_type: str = "lab", topic: str = ""):
        return {t: step_hint(day_type, topic, {"type": t, "text": t}) for t in STEP_TYPES}

    @api.post("/api/steps/{step_id}")
    def toggle_step(step_id: str, payload: dict = Body(...)):
        with A.mutation() as ctx:
            try:
                res = logic.set_step_done(A.plan, A.progress, step_id, bool(payload.get("done")), A.now(), A.rng)
            except KeyError:
                raise HTTPException(404, "Nie ma takiego kroku") from None
            A.save("progress.json")
            ctx["events"].update({"loot": res["loot"], "day_completed": res["day_completed"]})
        return A.respond(ctx)

    @api.post("/api/steps/{step_id}/what")
    def set_step_what(step_id: str, payload: dict = Body(...)):
        with A.lock:
            found = logic.find_step(A.plan, step_id)
            if not found:
                raise HTTPException(404, "Nie ma takiego kroku")
            found[3]["what"] = str(payload.get("what", ""))[:2000]
            A.save("plan.json")
        return {"ok": True}

    @api.put("/api/lesson-pos/{day_id}")
    def set_lesson_pos(day_id: str, payload: dict = Body(...)):
        """Miejsce w lekcji (segment), żeby wznowić dokładnie tam, gdzie skończyłeś."""
        try:
            pos, total = int(payload.get("pos", 0)), int(payload.get("total", 0))
        except (TypeError, ValueError):
            raise HTTPException(400, "pos i total muszą być liczbami") from None
        with A.lock:
            if not logic.find_day(A.plan, day_id):
                raise HTTPException(404, "Nie ma takiego dnia")
            A.progress.setdefault("lesson_pos", {})[day_id] = {"pos": max(0, pos), "total": max(0, total),
                                                               "at": A.now().isoformat(timespec="seconds")}
            A.save("progress.json")
        return {"ok": True}

    @api.post("/api/days/{day_id}")
    def toggle_day(day_id: str, payload: dict = Body(...)):
        with A.mutation() as ctx:
            try:
                completed = logic.set_day_done(A.plan, A.progress, day_id, bool(payload.get("done")), A.now())
            except KeyError:
                raise HTTPException(404, "Nie ma takiego dnia") from None
            A.save("progress.json")
            ctx["events"]["day_completed"] = completed
        return A.respond(ctx)

    @api.post("/api/exam/{item_id}")
    def toggle_exam(item_id: str, payload: dict = Body(...)):
        with A.mutation() as ctx:
            try:
                res = logic.set_exam_done(A.plan, A.progress, item_id, bool(payload.get("done")), A.now())
            except KeyError:
                raise HTTPException(404, "Nie ma takiego punktu sprawdzianu") from None
            A.save("progress.json")
            ctx["events"]["boss_defeated"] = res["boss_defeated"]
        return A.respond(ctx)

    # ------------------------------------------------ import / eksport ----
    def _apply_import(parsed: dict, apply: bool) -> dict:
        if parsed["kind"] == "plan":
            plan = importer.ensure_ids(parsed["plan"])
            importer.validate_plan(plan)
            weeks = sum(len(s.get("weeks", [])) for s in plan["stages"])
            info = {"kind": "plan", "result": [{"stages": len(plan["stages"]), "weeks": weeks}]}
            if apply:
                with A.mutation() as ctx:
                    A.store.write("plan.json", plan)
                    logic.cleanup_progress(plan, A.progress)
                    A.save("progress.json")
                return {**A.respond(ctx), **info, "applied": True}
            return {**info, "applied": False}
        res = importer.apply_weeks(A.plan, parsed["weeks"])
        info = {"kind": "weeks", "result": res["summary"]}
        if apply:
            with A.mutation() as ctx:
                A.store.write("plan.json", res["plan"])
                for sid in res["done_steps"]:
                    logic.set_step_done(res["plan"], A.progress, sid, True, A.now(), A.rng)
                logic.cleanup_progress(res["plan"], A.progress)
                A.save("progress.json")
            return {**A.respond(ctx), **info, "applied": True}
        return {**info, "applied": False}

    @api.post("/api/import/markdown")
    def import_md(payload: dict = Body(...)):
        weeks = importer.parse_markdown(str(payload.get("text", "")))
        with A.lock:
            return _apply_import({"kind": "weeks", "weeks": weeks}, bool(payload.get("apply")))

    @api.post("/api/import/json")
    def import_json(payload: dict = Body(...)):
        data = payload.get("data")
        if isinstance(data, str):
            try:
                data = json.loads(data)
            except json.JSONDecodeError as e:
                raise HTTPException(400, f"Niepoprawny JSON: {e}") from None
        parsed = importer.parse_json(data)
        with A.lock:
            return _apply_import(parsed, bool(payload.get("apply")))

    @api.get("/api/export/markdown")
    def export_md():
        with A.lock:
            text = importer.export_markdown(A.plan, A.progress)
        return PlainTextResponse(text, media_type="text/markdown; charset=utf-8",
                                 headers={"Content-Disposition": 'attachment; filename="cyber-quest-plan.md"'})

    @api.get("/api/export/json")
    def export_json():
        with A.lock:
            text = json.dumps(A.plan, ensure_ascii=False, indent=1)
        return Response(text, media_type="application/json",
                        headers={"Content-Disposition": 'attachment; filename="cyber-quest-plan.json"'})

    @api.get("/api/export/backup")
    def export_backup():
        """Pełna kopia (data/*.json + vault/) — ten sam układ co w wersji web; do przeniesienia danych na konto."""
        import io
        import zipfile
        buf = io.BytesIO()
        with A.lock:
            files = {"plan.json": A.plan, "progress.json": A.progress, "time_log.json": A.timelog,
                     "settings.json": A.settings}
            v = A.vault()
            with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
                z.writestr("README.txt", "Cyber Quest — pełna kopia (wersja lokalna)\n\n"
                           "data/   plan, postępy, czas, ustawienia\nvault/  notatki Markdown\n\n"
                           "Wersja web: Ustawienia → Konto i dane → „Wczytaj kopię”.\n")
                for name, obj in files.items():
                    z.writestr(f"data/{name}", json.dumps(obj, ensure_ascii=False, indent=1))
                for p in sorted(v.root.rglob("*")):
                    rel = p.relative_to(v.root)
                    if any(part.startswith(".") for part in rel.parts):
                        continue
                    if p.is_dir():
                        z.writestr(f"vault/{rel.as_posix()}/", "")
                    elif p.suffix.lower() == ".md":
                        z.write(p, f"vault/{rel.as_posix()}")
        name = f"cyber-quest-kopia-{A.now().date().isoformat()}.zip"
        return Response(buf.getvalue(), media_type="application/zip",
                        headers={"Content-Disposition": f'attachment; filename="{name}"'})

    # ----------------------------------------------------------- pauza ----
    @api.post("/api/pause")
    def set_pause(payload: dict = Body(...)):
        on = bool(payload.get("on"))
        with A.mutation() as ctx:
            s, p = A.settings, A.progress
            today = A.now().date().isoformat()
            pauses = p.setdefault("pauses", [])
            if on and not s.get("paused"):
                pauses.append({"start": today, "end": None})
            elif not on and s.get("paused"):
                for pz in pauses:
                    if not pz.get("end"):
                        pz["end"] = today
            s["paused"] = on
            A.save("settings.json", "progress.json")
        return A.respond(ctx)

    # -------------------------------------------------------- ustawienia ----
    @api.get("/api/settings")
    def get_settings():
        with A.lock:
            s = dict(A.settings)
            s["vault_resolved"] = str(A.vault().root)
            s["data_dir"] = str(A.store.data_dir)
            s["backups"] = [b.name for b in A.store.list_backups()]
            return s

    @api.put("/api/settings")
    def put_settings(payload: dict = Body(...)):
        allowed = {"sounds": bool, "calm": bool, "font_size": int, "vault_path": str, "notifications": bool,
                   "min_days_per_week": int, "port": int, "new_cards_per_day": int, "daily_goal_minutes": int,
                   "show_streak": bool, "evening_from": int}
        with A.lock:
            s = A.settings
            for k, typ in allowed.items():
                if k in payload:
                    try:
                        s[k] = typ(payload[k])
                    except (TypeError, ValueError):
                        raise HTTPException(400, f"Nieprawidłowa wartość: {k}") from None
            if payload.get("theme") in ("dark", "light", "system"):  # motyw: ciemny (domyślny), jasny albo jak w systemie
                s["theme"] = payload["theme"]
            if isinstance(payload.get("lesson_view"), dict):  # Segmenty/Lista — osobno dla lekcji do czytania i labów
                lv = s.setdefault("lesson_view", {})
                for cat, v in payload["lesson_view"].items():
                    if cat in ("read", "lab") and v in ("seg", "list"):
                        lv[cat] = v
            s["font_size"] = max(16, min(22, s["font_size"]))
            s["min_days_per_week"] = max(1, min(7, s["min_days_per_week"]))
            s["new_cards_per_day"] = max(0, min(50, int(s.get("new_cards_per_day", srs.DEFAULT_NEW_PER_DAY))))
            s["daily_goal_minutes"] = max(10, min(600, int(s.get("daily_goal_minutes") or course_mod.DEFAULT_DAILY_GOAL)))
            s["evening_from"] = sleep_mod.evening_from(s)
            if isinstance(payload.get("exam_dates"), dict):  # daty egzaminów (opcjonalne) — „do egzaminu N dni”
                ex = s.setdefault("exam_dates", {})
                for cid, v in payload["exam_dates"].items():
                    if cid not in course_mod.CERT_IDS:
                        continue
                    v = str(v or "").strip()
                    if not v:
                        ex.pop(cid, None)
                        continue
                    try:
                        ex[cid] = date.fromisoformat(v).isoformat()
                    except ValueError:
                        raise HTTPException(400, f"Nieprawidłowa data egzaminu: {v}") from None
            if not s["vault_path"].strip():
                s["vault_path"] = "./vault"
            A.save("settings.json")
            vault_root = str(A.vault().root)
        return {**A.respond(), "vault_resolved": vault_root}

    # ----------------------------------------------------------- timer ----
    def _sync_ctx():
        with A.mutation() as ctx:
            results = timer.sync(A.timelog, A.plan, A.progress, A.now(), A.rng)
            if results:
                A.save("time_log.json", "progress.json")
            ctx["events"].update(_timer_events(results))
        return ctx

    def _timer_events(results: list[dict]) -> dict:
        return {
            "completed_steps": [r["completed"]["text"] for r in results if r.get("completed")],
            "loot": next((r["step_result"]["loot"] for r in results if r.get("step_result") and r["step_result"]["loot"]), None),
            "day_completed": any(r.get("step_result") and r["step_result"]["day_completed"] for r in results),
            "finished": any(r.get("finished") for r in results),
            "entry": next((r["entry"] for r in results if r.get("entry")), None),
        }

    @api.get("/api/timer")
    def get_timer():
        ctx = _sync_ctx()
        with A.lock:
            return {**A.respond(ctx), "timer": timer.view(A.timelog, A.plan, A.now())}

    @api.post("/api/timer/sync")
    def post_sync():
        return get_timer()

    @api.post("/api/timer/start")
    def timer_start(payload: dict = Body(...)):
        with A.mutation() as ctx:
            mode = payload.get("mode", "session")
            day_id = payload.get("day_id")
            if not day_id:
                td = logic.today_day(A.plan, A.progress)
                day_id = td[2]["id"] if td else None
            timer.start(A.timelog, A.plan, mode, A.now(), day_id, str(payload.get("topic", "")),
                        payload.get("start_step"), A.progress)
            A.save("time_log.json")
        return {**A.respond(ctx), "timer": timer.view(A.timelog, A.plan, A.now())}

    @api.post("/api/timer/pause")
    def timer_pause():
        with A.lock:
            timer.pause(A.timelog, A.now())
            A.save("time_log.json")
            return {**A.respond(), "timer": timer.view(A.timelog, A.plan, A.now())}

    @api.post("/api/timer/resume")
    def timer_resume():
        with A.lock:
            timer.resume(A.timelog, A.now())
            A.save("time_log.json")
            return {**A.respond(), "timer": timer.view(A.timelog, A.plan, A.now())}

    @api.post("/api/timer/stop")
    def timer_stop():
        with A.mutation() as ctx:
            entry = timer.stop(A.timelog, A.now())
            A.save("time_log.json")
            ctx["events"]["entry"] = entry
            ctx["events"]["finished"] = True
        return {**A.respond(ctx), "timer": timer.view(A.timelog, A.plan, A.now())}

    @api.post("/api/timer/advance")
    def timer_advance():
        with A.mutation() as ctx:
            res = timer.advance(A.timelog, A.plan, A.progress, A.now(), carry=False, rng=A.rng)
            A.save("time_log.json", "progress.json")
            ctx["events"].update(_timer_events([res]))
        return {**A.respond(ctx), "timer": timer.view(A.timelog, A.plan, A.now())}

    # ---------------------------------------------------- wpisy czasu ----
    @api.get("/api/time")
    def list_time(limit: int = 200):
        with A.lock:
            entries = sorted(A.timelog["entries"], key=lambda e: e["start"], reverse=True)[:limit]
            return {"entries": entries}

    @api.post("/api/time")
    def add_time(payload: dict = Body(...)):
        with A.mutation() as ctx:
            try:
                minutes = float(payload.get("minutes", 0))
            except (TypeError, ValueError):
                raise HTTPException(400, "Nieprawidłowe minuty") from None
            if minutes <= 0:
                raise HTTPException(400, "Podaj liczbę minut większą od zera")
            start = payload.get("start") or logic.iso(A.now() - timedelta(minutes=minutes))
            entry = timer.add_manual_entry(A.timelog, A.plan, start, minutes, payload.get("day_id") or "",
                                           payload.get("topic") or "", payload.get("note") or "")
            A.save("time_log.json")
        return {**A.respond(ctx), "entry": entry}

    @api.put("/api/time/{entry_id}")
    def edit_time(entry_id: str, payload: dict = Body(...)):
        with A.mutation() as ctx:
            entry = timer.update_entry(A.timelog, A.plan, entry_id, payload)
            A.save("time_log.json")
        return {**A.respond(ctx), "entry": entry}

    @api.delete("/api/time/{entry_id}")
    def delete_time(entry_id: str):
        with A.mutation() as ctx:
            timer.delete_entry(A.timelog, entry_id)
            A.save("time_log.json")
        return A.respond(ctx)

    # -------------------------------------------------------- dziennik ----
    @api.post("/api/journal")
    def journal(payload: dict = Body(...)):
        fields = {k: str(payload.get(k, "")).strip() for k in ("did", "learned", "hard", "next")}
        if not any(fields.values()):
            raise HTTPException(400, "Wypełnij przynajmniej jedno pole")
        with A.mutation() as ctx:
            now = A.now()
            day_id = payload.get("day_id") or ""
            found = logic.find_day(A.plan, day_id) if day_id else None
            title = found[2].get("title", "") if found else ""
            path = A.vault().write_journal(fields, now.date(), title, day_id)
            A.progress["journal"].append({"date": now.date().isoformat(), "ts": logic.iso(now), "day_id": day_id,
                                          "next": fields["next"], "path": path})
            A.save("progress.json")
        return {**A.respond(ctx), "path": path}

    # -------------------------------------------------------- notatki ----
    @api.get("/api/notes/tree")
    def notes_tree():
        v = A.vault()
        return {"tree": v.tree(), "root": str(v.root), "templates": {k: t["label"] for k, t in TEMPLATES.items()}}

    @api.get("/api/notes/file")
    def note_read(path: str):
        return A.vault().read(path)

    @api.put("/api/notes/file")
    def note_write(payload: dict = Body(...)):
        return A.vault().write(str(payload.get("path", "")), str(payload.get("content", "")))

    @api.post("/api/notes/new")
    def note_new(payload: dict = Body(...)):
        template = payload.get("template") or "pusta"
        with A.mutation() as ctx:
            res = A.vault().create(payload.get("folder"), str(payload.get("title", "")), template,
                                   str(payload.get("plan_day") or ""), A.now().date())
            A.progress["notes_created"].append({"path": res["path"], "ts": logic.iso(A.now()), "kind": template})
            A.save("progress.json")
        return {**A.respond(ctx), **res}

    @api.get("/api/lesson/{day_id}")
    def get_lesson(day_id: str):
        with A.lock:
            found = logic.find_day(A.plan, day_id)
            if not found:
                raise HTTPException(404, "Nie ma takiego dnia")
            _, week, day = found
            lesson = lessons_mod.lesson_for_day(day, week)
            default = lessons_mod.default_lesson(int(week.get("num") or 0), week.get("title", ""), day.get("weekday") or "")
            md = day.get("lesson_md") or (lessons_mod.lesson_to_markdown(lesson) if lesson else
                                          "cel: \n\n### Blok 1\n1. \n\n### Źródła\n\n### Zapamiętaj\n- \n\n### Zanotuj\n- \n")
            return {"markdown": md, "custom": bool(day.get("lesson_md")), "has_default": default is not None, "lesson": lesson}

    @api.put("/api/lesson/{day_id}")
    def put_lesson(day_id: str, payload: dict = Body(...)):
        md = str(payload.get("markdown") or "")
        with A.lock:
            found = logic.find_day(A.plan, day_id)
            if not found:
                raise HTTPException(404, "Nie ma takiego dnia")
            day = found[2]
            if md.strip():
                try:
                    lessons_mod.parse_day_body(md.splitlines(), lessons_mod._new_day())
                except lessons_mod.LessonError as e:
                    raise HTTPException(400, f"Błąd w lekcji: {e}") from None
                day["lesson_md"] = md
            else:
                day.pop("lesson_md", None)
            A.save("plan.json")
        return {"ok": True, "custom": bool(md.strip())}

    @api.post("/api/notes/from-lesson")
    def note_from_lesson(payload: dict = Body(...)):
        day_id = str(payload.get("day_id") or "")
        with A.lock:
            found = logic.find_day(A.plan, day_id)
            if not found:
                raise HTTPException(404, "Nie ma takiego dnia")
            stage, week, day = found
            lesson = lessons_mod.lesson_for_day(day, week)
        if not lesson:
            raise HTTPException(400, "Ten dzień nie ma lekcji")
        title = f"T{week.get('num')} {WEEKDAY_LABELS.get(day.get('weekday'), '')} — {lesson.get('title') or day.get('title', '')}"
        body = [f"# {lesson.get('title') or day.get('title', '')}", "", f"> {lesson.get('goal', '')}", "",
                "## Zapamiętaj (moimi słowami)"]
        for r in lesson.get("remember", []):
            body += [f"- **{r}**", "  - moimi słowami: ", ""]
        body += ["## Zanotuj"]
        for n in lesson.get("notes", []):
            body += [f"### {n}", "", ""]
        body += ["## Komendy i przykłady", "", "```bash", "", "```", "", "## Źródła"]
        body += [f"- [{r['title']}]({r['url']})" for r in lesson.get("resources", [])]
        body += ["", "## ❓ Do powtórki", "- ", "", f"#T{week.get('num')}"]
        with A.mutation() as ctx:
            v = A.vault()
            folder = "10-Pojecia"
            p = v.unique_path(folder, title)
            p.parent.mkdir(parents=True, exist_ok=True)
            from .vault import dump_frontmatter
            content = dump_frontmatter({"tags": ["lekcja", f"tydzien-{week.get('num')}"], "plan_day": day_id,
                                        "created": A.now().date().isoformat()}) + "\n" + "\n".join(body) + "\n"
            res = v.write(v.rel(p), content)
            A.progress["notes_created"].append({"path": res["path"], "ts": logic.iso(A.now()), "kind": "lekcja"})
            A.save("progress.json")
        return {**A.respond(ctx), "path": res["path"], "content": content}

    # ------------------------------------------- notatka w trybie lekcji ----
    def _lesson_note_target(day_id: str):
        """Notatka lekcji dla dnia: istniejąca (preferowany tag „lekcja”, najnowsza) albo None."""
        notes = A.vault().notes_for_days({day_id})
        if not notes:
            return None
        from .vault import extract_tags
        def key(n):
            p = A.vault().safe(n["path"])
            return ("lekcja" in [t.lower() for t in extract_tags(n["content"])], p.stat().st_mtime)
        return max(notes, key=key)

    @api.get("/api/lesson-note/{day_id}")
    def lesson_note_get(day_id: str):
        if not logic.find_day(A.plan, day_id):
            raise HTTPException(404, "Nie ma takiego dnia")
        from .vault import parse_frontmatter
        n = _lesson_note_target(day_id)
        if not n:
            return {"path": None, "body": ""}
        _, body = parse_frontmatter(n["content"])
        return {"path": n["path"], "body": body.lstrip("\n")}

    def _lesson_note_open(day_id: str, week: dict, day: dict, create: bool):
        """(ścieżka, frontmatter, treść, czy_nowa) notatki lekcji; None, gdy nie ma i nie tworzymy."""
        from .vault import parse_frontmatter
        n = _lesson_note_target(day_id)
        if n:
            fm, body = parse_frontmatter(n["content"])
            return n["path"], fm, body.lstrip("\n"), False
        if not create:
            return None
        v = A.vault()
        lesson = lessons_mod.lesson_for_day(day, week) or {}
        title = (f"T{week.get('num')} {WEEKDAY_LABELS.get(day.get('weekday'), '')} — "
                 f"{lesson.get('title') or day.get('title', '')}")
        p = v.unique_path("10-Pojecia", title)
        p.parent.mkdir(parents=True, exist_ok=True)
        rel = v.rel(p)
        fm = {"tags": ["lekcja", f"tydzien-{week.get('num')}"], "plan_day": day_id, "created": A.now().date().isoformat()}
        A.progress["notes_created"].append({"path": rel, "ts": logic.iso(A.now()), "kind": "lekcja"})
        return rel, fm, "", True

    @api.put("/api/lesson-note/{day_id}")
    def lesson_note_put(day_id: str, payload: dict = Body(...)):
        body = str(payload.get("body") or "")
        from .vault import dump_frontmatter, parse_frontmatter
        with A.mutation() as ctx:
            found = logic.find_day(A.plan, day_id)
            if not found:
                raise HTTPException(404, "Nie ma takiego dnia")
            _, week, day = found
            v = A.vault()
            n = None
            hint = str(payload.get("path") or "")
            if hint:  # szybka ścieżka przy autozapisie: klient zna już plik
                try:
                    cur = v.read(hint)
                    if cur.get("plan_day") == day_id:
                        n = {"path": cur["path"], "content": cur["content"]}
                except Exception:
                    n = None
            if n:
                fm, _ = parse_frontmatter(n["content"])
                rel = n["path"]
            else:
                if not body.strip() and not _lesson_note_target(day_id):
                    return {"ok": True, "path": None, "created": False}
                rel, fm, _, made = _lesson_note_open(day_id, week, day, create=True)
                if made:
                    A.save("progress.json")
                n = None if made else {"path": rel}
            created = not n
            content = (dump_frontmatter(fm) + "\n" if fm else "") + body.rstrip() + "\n"
            res = v.write(rel, content)
        if created:
            return {**A.respond(ctx), "path": res["path"], "created": True}
        return {"ok": True, "path": res["path"], "created": False}

    # ------------------------------------------------------- powtórki ----
    def _review_item(q: dict, stage: dict, week: dict, day: dict, lesson: dict | None, card: dict | None, now) -> dict:
        return {**q, "lesson_title": (lesson or {}).get("title") or day.get("title", ""),
                "weekday_label": WEEKDAY_LABELS.get(day.get("weekday"), ""), "week_num": week.get("num"),
                "week_id": week["id"], "stage_color": stage.get("color") or "",
                "is_new": card is None, "preview": srs.preview(card, now),
                "lapses": (card or {}).get("lapses", 0), "reps": (card or {}).get("reps", 0)}

    @api.get("/api/reviews")
    def get_reviews(limit: int = 15, week: str = ""):
        """Kolejka powtórek: zaległe i dzisiejsze karty (przeplatane między lekcjami) + nowe pytania z ukończonych lekcji."""
        limit = max(1, min(100, limit))
        with A.lock:
            now = A.now()
            due = srs.due_cards(A.progress, now)
            found_days: dict[str, tuple] = {}
            for _, c in due:
                did = c.get("day", "")
                if did and did not in found_days:
                    f = logic.find_day(A.plan, did)
                    if f:
                        st, wk, dy = f
                        found_days[did] = (st, wk, dy, lessons_mod.lesson_for_day(dy, wk),
                                           _lesson_note_open(did, wk, dy, create=False))
            new_cands = A.new_card_candidates(week or None)
            new_left = A.new_cards_left()
            cards = dict(A.progress.get("srs", {}))
            weeks_all: dict[str, dict] = {}
        qcache: dict[str, dict] = {}
        groups: dict[str, list] = {}
        for qid, card in due:
            did = card.get("day", "")
            if did not in found_days:
                continue
            st, wk, dy, lesson, note = found_days[did]
            if did not in qcache:
                qcache[did] = {q["id"]: q for q in questions_mod.build(lesson, dy.get("steps", []), did)}
            q = qcache[did].get(qid)
            if not q:
                continue  # pytanie zniknęło z lekcji (edycja treści) — karta czeka, nie pokazujemy jej
            q = dict(q)
            if q["kind"] == "note":
                mine = questions_mod.read_answer(note[2], q["text"]) if note else ""
                if not (mine or "").strip():
                    continue
                q.update(kind="recall", answer=mine, ref=(lesson or {}).get("remember", []))
            w = weeks_all.setdefault(wk["id"], {"id": wk["id"], "num": wk.get("num"), "title": wk.get("title", ""), "due": 0})
            w["due"] += 1
            if week and wk["id"] != week:
                continue
            groups.setdefault(did, []).append(_review_item(q, st, wk, dy, lesson, card, now))
        due_items = questions_mod.interleave(list(groups.values()))
        new_items = []
        for q, st, wk, dy in new_cands[:new_left]:
            new_items.append(_review_item(q, st, wk, dy, lessons_mod.lesson_for_day(dy, wk), None, now))
        new_items = questions_mod.interleave([[x for x in new_items if x["day_id"] == d] for d in dict.fromkeys(x["day_id"] for x in new_items)])
        items = due_items + new_items
        with A.lock:
            fc = srs.forecast(A.progress, now)
        return {"items": items[:limit], "due": len(due_items), "new": len(new_items), "total": len(items),
                "new_per_day": int(A.settings.get("new_cards_per_day", srs.DEFAULT_NEW_PER_DAY)), "new_left": new_left,
                "weeks": sorted(weeks_all.values(), key=lambda w: w["num"] or 0), "forecast": fc,
                "cards": len(cards)}

    @api.get("/api/practice")
    def get_practice(day: str = "", week: str = "", limit: int = 15):
        """„Ćwicz ten temat”: pytania jednej lekcji (albo tygodnia) — najpierw najsłabsze, potem jeszcze nieprzerobione.
        Oceny idą przez POST /api/reviews/{qid} (ctx „cwiczenie”), więc FSRS uwzględnia też wcześniejszą powtórkę."""
        limit = max(1, min(50, limit))
        with A.lock:
            now = A.now()
            if day:
                found = logic.find_day(A.plan, day)
                if not found:
                    raise HTTPException(404, "Nie ma takiego dnia")
                scope = [found]
            elif week:
                scope = [(st, wk, dy) for st, wk, dy in logic.iter_days(A.plan) if wk["id"] == week]
                if not scope:
                    raise HTTPException(404, "Nie ma takiego tygodnia")
            else:
                raise HTTPException(400, "Podaj lekcję (day) albo tydzień (week)")
            hist = mastery_mod.history(A.progress)
            cards = dict(A.progress.get("srs", {}))
            notes = {dy["id"]: _lesson_note_open(dy["id"], wk, dy, create=False) for _, wk, dy in scope}
        seen, fresh = [], []
        for st, wk, dy in scope:
            lesson = lessons_mod.lesson_for_day(dy, wk)
            for q in questions_mod.build(lesson, dy.get("steps", []), dy["id"]):
                q = dict(q)
                if q["kind"] == "note":
                    note = notes.get(dy["id"])
                    mine = questions_mod.read_answer(note[2], q["text"]) if note else ""
                    if not (mine or "").strip():
                        continue  # bez Twojej notatki nie ma czego przypominać
                    q.update(kind="recall", answer=mine, ref=(lesson or {}).get("remember", []))
                item = _review_item(q, st, wk, dy, lesson, cards.get(q["id"]), now)
                h = hist.get(q["id"])
                if h:
                    mem = mastery_mod._memory(cards.get(q["id"]), now)
                    seen.append(((h["rating"] or 2.5), mem if mem is not None else 1.0, item))
                else:
                    fresh.append(item)
        seen.sort(key=lambda x: (x[0], x[1]))
        items = [x[2] for x in seen] + fresh
        return {"items": items[:limit], "total": len(items), "weak": sum(1 for x in seen if x[0] <= 2)}

    @api.get("/api/mastery")
    def get_mastery():
        """Postęp: opanowanie wg modułów i obszarów, najsłabsze tematy, kalendarz aktywności."""
        with A.lock:
            now = A.now()
            out = mastery_mod.overview(A.plan, A.progress, now)
            out["calendar"] = mastery_mod.calendar(A.progress, A.timelog, now.date())
            out["streak"] = logic.streak_info(A.progress, A.timelog, A.settings, now.date())
            out["show_streak"] = bool(A.settings.get("show_streak", True))
            return out

    @api.post("/api/reviews/{qid}")
    def post_review(qid: str, payload: dict = Body(...)):
        """Ocena powtórki 1–4 → nowy termin z FSRS, XP (raz dziennie na kartę)."""
        try:
            rating = int(payload.get("rating"))
        except (TypeError, ValueError):
            raise HTTPException(400, "Ocena musi być 1–4") from None
        if rating not in srs.RATINGS:
            raise HTTPException(400, "Ocena musi być 1–4")
        where = str(payload.get("ctx") or "powtorki")[:20]
        day_id = str(payload.get("day_id") or "")
        with A.mutation() as ctx:
            now = A.now()
            xp, new_card = _apply_review(qid, rating, where, day_id, now)
            A.save("progress.json")
        return A.respond(ctx, xp=xp, card=new_card, next=srs.interval_label(new_card["ivl"]),
                         preview=srs.preview(new_card, now))

    def _apply_review(qid: str, rating: int, where: str, day_id: str, now) -> tuple[int, dict]:
        """Ocena 1–4 → FSRS i dziennik powtórek (wołający zapisuje postęp)."""
        cards = A.progress.setdefault("srs", {})
        card = cards.get(qid)
        if card is None:  # nowa karta — tylko pytanie, które naprawdę jest w tej lekcji
            _, _, _, _, qs = _day_questions(day_id)
            if not any(q["id"] == qid for q in qs):
                raise HTTPException(404, "Nie ma takiego pytania (lekcja mogła się zmienić)")
        xp = srs.review_xp(A.progress, qid, rating, now)
        new_card = srs.review(card, rating, now, day_id or (card or {}).get("day", ""))
        cards[qid] = new_card
        A.progress.setdefault("review_log", []).append({"qid": qid, "rating": rating, "ts": logic.iso(now), "ctx": where,
                                                        "ivl": new_card["ivl"], "xp": xp, "new": card is None})
        return xp, new_card

    # ------------------------------------------------ przed snem i rano ----
    def _day_bundle(day_id: str, cache: dict):
        """Dzień z pytaniami gotowymi do powtórki: „Zanotuj” tylko z Twoją odpowiedzią, na końcu przypomnienie lekcji."""
        if day_id in cache:
            return cache[day_id]
        found = logic.find_day(A.plan, day_id)
        if not found:
            cache[day_id] = None
            return None
        st, wk, dy = found
        lesson = lessons_mod.lesson_for_day(dy, wk)
        remember = (lesson or {}).get("remember", [])
        note = _lesson_note_open(day_id, wk, dy, create=False)
        qs = {}
        for q in questions_mod.build(lesson, dy.get("steps", []), day_id):
            q = dict(q)
            if q["kind"] == "note":
                mine = questions_mod.read_answer(note[2], q["text"]) if note else ""
                if not (mine or "").strip():
                    continue
                q.update(kind="recall", answer=mine, ref=remember)
            qs[q["id"]] = q
        if remember:
            rid = sleep_mod.RECAP + day_id
            title = (lesson or {}).get("title") or dy.get("title", "")
            qs[rid] = {"id": rid, "day_id": day_id, "source": "zapamietaj", "kind": "recall", "options": [], "correct": [],
                       "text": f"Co było najważniejsze w lekcji „{title}”? Powiedz 2–3 rzeczy własnymi słowami.",
                       "answer": "", "accept": [], "explain": "", "after": "", "code": "", "format": "", "step_id": None,
                       "ref": remember}
        cache[day_id] = (st, wk, dy, lesson, qs)
        return cache[day_id]

    def _sleep_item(qid: str, day_id: str, cache: dict, now) -> dict | None:
        b = _day_bundle(day_id, cache)
        q = b[4].get(qid) if b else None
        if not q:
            return None  # pytanie zniknęło (edycja treści) albo notatka jest pusta
        it = _review_item(q, *b[:4], A.progress.get("srs", {}).get(qid), now)
        if qid.startswith(sleep_mod.RECAP):
            it.update(is_new=False, preview={})  # przypomnienie lekcji nie jest kartą FSRS
        return it

    def _evening_items(now) -> tuple[list[dict], str]:
        """Do 5 kart z dzisiaj: dzisiejsza lekcja na przemian z powtórkami, które nie wyszły; słabsze najpierw.
        Bez dzisiejszej nauki — najsłabsze karty ostatniej ukończonej lekcji."""
        rec = sleep_mod.evening_record(A.progress, now)
        rated = {c.get("qid") for c in rec.get("cards", [])}
        left = max(0, sleep_mod.ROUND - len(rated))
        cache: dict = {}
        pool, lessons = sleep_mod.today_material(A.progress, now)
        order = {d["id"]: i for i, (_, _, d) in enumerate(logic.iter_days(A.plan))}
        source = "today"
        if not pool and not lessons:
            done = {k: v for k, v in A.progress.get("days_done", {}).items() if k in order}
            if not done:
                return [], ""
            source = "last"
            lessons = [max(done, key=lambda k: (str(done[k]), order[k]))]
        # grupa 0 = z lekcji, 1 = powtórka, która nie wyszła, 2 = powtórka, która wyszła, 3 = przypomnienie całej lekcji
        ranked = {x["qid"]: (0 if x["lesson"] else 1 if x["weak"] else 2, not x["weak"], x["day"]) for x in pool}
        cards = A.progress.get("srs", {})
        for did in sorted(lessons, key=lambda k: order.get(k, 0)):
            b = _day_bundle(did, cache)
            for qid in (b[4] if b else {}):
                ranked.setdefault(qid, (3 if qid.startswith(sleep_mod.RECAP) else 0, True, did))
        # w grupie: najpierw te, które szły słabo, potem o najsłabszej pamięci (jeszcze bez oceny = 0)
        keys = sorted(ranked, key=lambda q: (ranked[q][1], float((cards.get(q) or {}).get("s") or 0)))
        by = [[q for q in keys if ranked[q][0] == g] for g in range(4)]
        keys = questions_mod.interleave(by[:2]) + by[2] + by[3]
        out = []
        for qid in keys:
            if len(out) >= left:
                break
            if qid in rated:
                continue
            it = _sleep_item(qid, ranked[qid][2], cache, now)
            if it:
                out.append(it)
        return out, source

    def _morning_items(now) -> list[dict]:
        cache: dict = {}
        items = [_sleep_item(c.get("qid", ""), c.get("day", ""), cache, now) for c in sleep_mod.morning_cards(A.progress, now)]
        return [x for x in items if x]

    def _sleep_state(now) -> dict:
        """Co „Dziś” ma podpowiedzieć: wieczorem powtórkę przed snem, rano jej drugą część."""
        start = sleep_mod.evening_from(A.settings)
        out = {"phase": "", "count": 0, "minutes": 0, "source": "", "from": start, "todo": "", "done": False}
        if not start:
            return out
        rec = sleep_mod.evening_record(A.progress, now)
        out["done"] = bool(rec.get("done"))
        if sleep_mod.is_evening(A.settings, now):
            if out["done"]:
                out["phase"] = "night"
                return out
            items, out["source"] = _evening_items(now)
            # wszystko ocenione, ale karta zamknięta przed ekranem końcowym — to też skończony wieczór
            out["phase"] = "evening" if items else "night" if rec.get("cards") else ""
        else:
            items = _morning_items(now)
            out["phase"] = "morning" if items else ""
            out["todo"] = sleep_mod.morning_record(A.progress, now).get("todo", "")
        out["count"] = len(items)
        out["minutes"] = sleep_mod.minutes(len(items))
        return out

    @api.get("/api/sleep")
    def get_sleep():
        """Karta „Sen” na ekranie Powtórki: stan wieczoru i ranka oraz ile pamiętasz po śnie."""
        with A.lock:
            now = A.now()
            rec = sleep_mod.evening_record(A.progress, now)
            return {"evening": {"count": 0 if rec.get("done") else len(_evening_items(now)[0]), "done": bool(rec.get("done"))},
                    "morning": {"count": len(_morning_items(now)), **sleep_mod.score(sleep_mod.morning_record(A.progress, now))},
                    "history": sleep_mod.history(A.progress), "from": sleep_mod.evening_from(A.settings)}

    @api.get("/api/sleep/evening")
    def get_sleep_evening():
        with A.lock:
            now = A.now()
            rec = sleep_mod.evening_record(A.progress, now)
            items, source = ([], "") if rec.get("done") else _evening_items(now)
            return {"items": items, "source": source, "done": bool(rec.get("done")), "rated": len(rec.get("cards", [])),
                    "todo": rec.get("todo", "")}

    @api.post("/api/sleep/evening")
    def post_sleep_evening(payload: dict = Body(...)):
        """Odpowiedź wieczorna (qid, day_id, ok) albo koniec wieczoru (done, todo). Nie zmienia terminów i nie daje XP."""
        with A.mutation() as ctx:
            now = A.now()
            if payload.get("qid"):
                qid, day_id = str(payload["qid"]), str(payload.get("day_id") or "")
                if not _sleep_item(qid, day_id, {}, now):
                    raise HTTPException(404, "Nie ma takiego pytania (lekcja mogła się zmienić)")
                rec = sleep_mod.rate_evening(A.progress, now, qid, day_id, bool(payload.get("ok")))
            else:
                rec = sleep_mod.close_evening(A.progress, now, bool(payload["done"]) if "done" in payload else None,
                                              str(payload["todo"] or "") if "todo" in payload else None)
            A.save("progress.json")
        return A.respond(ctx, record=rec)

    @api.get("/api/sleep/morning")
    def get_sleep_morning():
        with A.lock:
            now = A.now()
            rec = sleep_mod.morning_record(A.progress, now)
            return {"items": _morning_items(now), "todo": rec.get("todo", ""), "score": sleep_mod.score(rec),
                    "cards": len(rec.get("cards", []))}

    @api.post("/api/sleep/morning")
    def post_sleep_morning(payload: dict = Body(...)):
        """Poranna ocena 1–4: pierwsza po śnie, więc to ona trafia do FSRS."""
        try:
            rating = int(payload.get("rating"))
        except (TypeError, ValueError):
            raise HTTPException(400, "Ocena musi być 1–4") from None
        if rating not in srs.RATINGS:
            raise HTTPException(400, "Ocena musi być 1–4")
        qid = str(payload.get("qid") or "")
        with A.mutation() as ctx:
            now = A.now()
            rec = sleep_mod.morning_record(A.progress, now)
            mine = next((c for c in rec.get("cards", []) if c.get("qid") == qid), None)
            if not mine:
                raise HTTPException(404, "Tego pytania nie było wczoraj wieczorem")
            mine.setdefault("am", rating)
            xp, card = (0, None) if qid.startswith(sleep_mod.RECAP) else _apply_review(qid, rating, "rano", mine.get("day", ""), now)
            A.save("progress.json")
        return A.respond(ctx, xp=xp, preview=srs.preview(card, now) if card else {}, score=sleep_mod.score(rec))

    # ------------------------------------------- słowniczek i ściąga ----
    @api.get("/api/reference")
    def get_reference():
        """Słowniczek (skróty i pojęcia) oraz opis flag narzędzi — do dymków i objaśnień komend."""
        return reference_mod.load()

    @api.get("/api/cheatsheet/{week_id}")
    def get_cheatsheet(week_id: str):
        """Ściąga tygodnia: komendy z lekcji (z objaśnieniem flag po stronie klienta) i pojęcia tygodnia."""
        with A.lock:
            found = next(((s, w) for s in A.plan["stages"] for w in s.get("weeks", []) if w["id"] == week_id), None)
            if not found:
                raise HTTPException(404, "Nie ma takiego tygodnia")
            _, week = found
            days = [(d, lessons_mod.lesson_for_day(d, week)) for d in week.get("days", [])]
        ref = reference_mod.load()
        cmds, seen = [], set()
        concepts = []
        for d, lesson in days:
            if not lesson:
                continue
            texts = [t for sec in lesson.get("sections", []) for t in sec.get("items", [])] + list(lesson.get("remember", []))
            texts += [q.get("answer", "") and f"`{q['answer']}`" for q in lesson.get("questions", []) if q.get("kind") == "cmd"]
            for c in reference_mod.commands_in(texts, ref["flags"]):
                if c not in seen:
                    seen.add(c)
                    cmds.append({"cmd": c, "day": WEEKDAY_LABELS.get(d.get("weekday"), "")})
            concepts += [c for c in lesson.get("concepts", []) if c not in concepts]
        return {"week": {"id": week["id"], "num": week.get("num"), "title": week.get("title", "")},
                "commands": cmds, "concepts": concepts}

    # ------------------------------------------- pytania i utrwalanie ----
    def _day_questions(day_id: str):
        found = logic.find_day(A.plan, day_id)
        if not found:
            raise HTTPException(404, "Nie ma takiego dnia")
        stage, week, day = found
        lesson = lessons_mod.lesson_for_day(day, week)
        return stage, week, day, lesson, questions_mod.build(lesson, day.get("steps", []), day_id)

    def _lesson_texts(lesson: dict | None) -> list[str]:
        if not lesson:
            return []
        out = [t for sec in lesson.get("sections", []) for t in sec.get("items", [])]
        return out + list(lesson.get("remember", [])) + list(lesson.get("notes", [])) + list(lesson.get("goals", []))

    def _last_grades(qids: set[str]) -> dict:
        out = {}
        for a in A.progress.get("answers", []):
            if a.get("qid") in qids:
                out[a["qid"]] = a.get("grade")
        return out

    @api.get("/api/questions/{day_id}")
    def get_questions(day_id: str):
        """Pytania do utrwalenia lekcji. Przy pytaniach z „Zanotuj” — Twoja dotychczasowa odpowiedź z notatki."""
        with A.lock:
            stage, week, day, lesson, qs = _day_questions(day_id)
            note = _lesson_note_open(day_id, week, day, create=False)
        body = note[2] if note else ""
        for q in qs:
            q["prev"] = (questions_mod.read_answer(body, q["text"]) or "") if q["kind"] in ("note", "open") else ""
        with A.lock:
            last = _last_grades({q["id"] for q in qs})
        return {"mode": "day", "title": (lesson or {}).get("title") or day.get("title", ""),
                "day": {"id": day["id"], "title": day.get("title", ""), "type": day.get("type"),
                        "weekday_label": WEEKDAY_LABELS.get(day.get("weekday"), "")},
                "week": {"id": week["id"], "num": week.get("num"), "title": week.get("title", "")},
                "stage_color": stage.get("color") or "", "questions": qs, "note_path": note[0] if note else None,
                "remember": (lesson or {}).get("remember", []), "last": last}

    @api.get("/api/questions/week/{week_id}")
    def get_week_questions(week_id: str):
        """Powtórka tygodnia: pytania ze wszystkich lekcji tygodnia, przeplatane.
        Punkty „Zanotuj” wchodzą jako pytania z pamięci, gdy masz już na nie odpowiedź w notatce."""
        with A.lock:
            found = next(((s, w) for s in A.plan["stages"] for w in s.get("weeks", []) if w["id"] == week_id), None)
            if not found:
                raise HTTPException(404, "Nie ma takiego tygodnia")
            stage, week = found
            days = [(d, lessons_mod.lesson_for_day(d, week)) for d in week.get("days", [])]
            notes = {d["id"]: _lesson_note_open(d["id"], week, d, create=False) for d, _ in days}
        groups = []
        for d, lesson in days:
            qs = questions_mod.build(lesson, d.get("steps", []), d["id"])
            body = notes[d["id"]][2] if notes[d["id"]] else ""
            group = []
            for q in qs:
                q["lesson_title"] = (lesson or {}).get("title") or d.get("title", "")
                q["weekday_label"] = WEEKDAY_LABELS.get(d.get("weekday"), "")
                if q["kind"] == "note":
                    mine = questions_mod.read_answer(body, q["text"]) or ""
                    if not mine.strip():
                        continue
                    q.update(kind="recall", answer=mine, ref=(lesson or {}).get("remember", []))
                group.append(q)
            groups.append(group)
        qs = questions_mod.interleave(groups)
        with A.lock:
            last = _last_grades({q["id"] for q in qs})
        return {"mode": "week", "title": f"Powtórka tygodnia {week.get('num')}: {week.get('title', '')}",
                "week": {"id": week["id"], "num": week.get("num"), "title": week.get("title", "")},
                "stage_color": stage.get("color") or "", "questions": qs, "last": last}

    @api.post("/api/answers")
    def post_answer(payload: dict = Body(...)):
        """Zapisuje odpowiedź: ocenę (do powtórek), XP i — przy pytaniach otwartych — tekst w notatce lekcji."""
        day_id = str(payload.get("day_id") or "")
        q_id = str(payload.get("qid") or "")
        grade = str(payload.get("grade") or "")
        text = str(payload.get("text") or "")[:20000]
        where = str(payload.get("ctx") or "utrwalenie")[:20]
        if grade not in ("ok", "partial", "wrong", "note"):
            raise HTTPException(400, "Ocena musi być: ok, partial, wrong albo note")
        from .vault import dump_frontmatter
        with A.mutation() as ctx:
            _, week, day, lesson, qs = _day_questions(day_id)
            q = next((x for x in qs if x["id"] == q_id), None)
            if not q:
                raise HTTPException(404, "Nie ma takiego pytania (lekcja mogła się zmienić)")
            kind = q["kind"]
            if kind == "note" and payload.get("recall"):
                kind = "recall"  # powtórka tygodnia: przypomnienie własnej notatki, bez zapisu
            if kind == "note":
                grade = "note"
                if not text.strip():
                    raise HTTPException(400, "Pusta odpowiedź — napisz choć jedno zdanie albo pomiń pytanie")
            elif grade == "note":
                raise HTTPException(400, "To pytanie wymaga oceny")
            if kind == "task" and grade in ("ok", "partial") and not questions_mod.check_task(q, text):
                grade = "wrong"  # zadanie z labu sprawdzamy też tutaj — XP tylko za zgodną odpowiedź
            own, note_path = True, None
            if text.strip() and kind in ("note", "open"):
                own = not questions_mod.copied(text, _lesson_texts(lesson))
                rel, fm, body, _ = _lesson_note_open(day_id, week, day, create=True)
                body = questions_mod.upsert_answer(body, "Zanotuj" if kind == "note" else "Utrwalenie", q["text"], text)
                A.vault().write(rel, (dump_frontmatter(fm) + "\n" if fm else "") + body)
                note_path = rel
            xp = logic.answer_xp(A.progress, q["id"], kind, grade, A.now(), own)
            srs.on_answer(A.progress, q["id"], day_id, kind, grade, A.now())  # odpowiedź trafia do powtórek
            A.progress.setdefault("answers", []).append({"qid": q["id"], "day": day_id, "kind": kind, "grade": grade,
                                                         "ts": logic.iso(A.now()), "ctx": where, "xp": xp})
            A.save("progress.json")
        return A.respond(ctx, note_path=note_path, own_words=own, xp=xp)

    @api.post("/api/notes/folder")
    def note_folder(payload: dict = Body(...)):
        return {"path": A.vault().mkdir(str(payload.get("path", "")))}

    @api.post("/api/notes/rename")
    def note_rename(payload: dict = Body(...)):
        return {"path": A.vault().rename(str(payload.get("old", "")), str(payload.get("new", "")))}

    @api.post("/api/notes/delete")
    def note_delete(payload: dict = Body(...)):
        return {"trashed": A.vault().delete(str(payload.get("path", "")))}

    @api.post("/api/notes/link")
    def note_link(payload: dict = Body(...)):
        day_id = str(payload.get("day_id") or "")
        if day_id and not logic.find_day(A.plan, day_id):
            raise HTTPException(404, "Nie ma takiego dnia")
        return A.vault().set_plan_day(str(payload.get("path", "")), day_id)

    @api.get("/api/notes/search")
    def note_search(q: str = ""):
        return {"results": A.vault().search(q)}

    @api.get("/api/notes/tags")
    def note_tags():
        return {"tags": A.vault().all_tags()}

    @api.get("/api/notes/for-day/{day_id}")
    def notes_for_day(day_id: str):
        return {"notes": [{k: n[k] for k in ("path", "name")} for n in A.vault().notes_for_days({day_id})]}

    @api.get("/api/days/list")
    def days_list():
        with A.lock:
            out = []
            for s, w, d in logic.iter_days(A.plan):
                out.append({"id": d["id"], "label": f"E{s.get('num')} · T{w.get('num')} · {WEEKDAY_LABELS.get(d.get('weekday'), '')} — {d.get('title', '')}",
                            "type": d.get("type"), "week_id": w["id"]})
            return {"days": out}

    # ----------------------------------------------------------- quiz ----
    @api.get("/api/quiz")
    def quiz():
        with A.lock:
            td = logic.today_day(A.plan, A.progress)
            if td:
                stage, week, _ = td
            else:
                stage = A.plan["stages"][-1]
                week = stage["weeks"][-1] if stage["weeks"] else {"days": [], "title": ""}
            day_ids = {d["id"] for d in week.get("days", [])}
            now = A.now()
        v = A.vault()
        notes = {n["path"]: n for n in v.notes_for_days(day_ids)}
        for n in v.notes_modified_since(now - timedelta(days=7)):
            notes.setdefault(n["path"], n)
        parts = [QUIZ_PROMPT, "", f"Temat tygodnia: {week.get('title', '')}", ""]
        key_points = lessons_mod.week_remember(int(week.get("num") or 0), week.get("title", ""))
        if key_points:
            parts += ["Najważniejsze punkty tego tygodnia (z lekcji) — pytaj głównie o nie:"] + [f"- {p}" for p in key_points] + [""]
        used = 0
        for n in sorted(notes.values(), key=lambda n: n["path"]):
            block = f"=== {n['path']} ===\n{n['content'].strip()}\n"
            if sum(len(p) for p in parts) + len(block) > QUIZ_MAX_CHARS:
                break
            parts.append(block)
            used += 1
        if not used:
            parts.append("(Brak notatek z tego tygodnia — zapytaj mnie o podstawy tematu tygodnia.)")
        return {"prompt": "\n".join(parts), "notes": used, "week": week.get("title", "")}

    # ------------------------------------------------------ portfolio ----
    @api.get("/api/portfolio")
    def get_portfolio():
        with A.lock:
            return {"items": A.progress["portfolio"]}

    @api.put("/api/portfolio")
    def put_portfolio(payload: dict = Body(...)):
        items = payload.get("items")
        if not isinstance(items, list):
            raise HTTPException(400, "Oczekiwano listy elementów")
        clean = []
        for it in items:
            if not isinstance(it, dict):
                continue
            status = it.get("status") if it.get("status") in ("todo", "doing", "done") else "todo"
            clean.append({"id": str(it.get("id") or os.urandom(5).hex()), "title": str(it.get("title", ""))[:200],
                          "status": status, "link": str(it.get("link", ""))[:500], "date": str(it.get("date", ""))[:10],
                          "note": str(it.get("note", ""))[:2000]})
        with A.mutation() as ctx:
            A.progress["portfolio"] = clean
            A.save("progress.json")
        return A.respond(ctx)

    # ------------------------------------------------ statystyki/odznaki ----
    @api.get("/api/stats")
    def stats():
        with A.lock:
            st = logic.compute_stats(A.plan, A.progress, A.timelog, A.now().date())
            st["xp"] = logic.xp_breakdown(A.plan, A.progress, A.timelog)
            st["streak"] = logic.streak_info(A.progress, A.timelog, A.settings, A.now().date())
            return st

    @api.get("/api/badges")
    def badges():
        with A.lock:
            owned = A.progress.get("badges", {})
            xp = A._xp()
            return {
                "badges": [{**b, "unlocked": owned.get(b["id"])} for b in logic.BADGES],
                "level": logic.level_info(xp),
                "ladder": [{"level": lvl, "title": t, "xp": logic.xp_for_level(lvl)} for lvl, t in logic.LEVEL_TITLES],
                "loot": sorted(A.progress.get("loot", {}).values(), key=lambda l: l.get("ts", ""), reverse=True),
                "bosses": [{"stage_id": s["id"], "num": s.get("num"), "boss": s.get("boss"), "color": s.get("color"),
                            "defeated": A.progress["bosses_defeated"].get(s["id"])} for s in A.plan["stages"]],
            }

    # ------------------------------------------------------------- git ----
    @api.get("/api/git/status")
    def git_status():
        v = A.vault()
        return {**gitops.status(v.root), "root": str(v.root)}

    @api.post("/api/git/init")
    def git_init():
        return gitops.init(A.vault().root)

    @api.post("/api/git/commit")
    def git_commit(payload: dict = Body(...)):
        with A.mutation() as ctx:
            res = gitops.commit(A.vault().root, str(payload.get("message", "")))
            A.progress["commits"] = int(A.progress.get("commits", 0)) + 1
            A.save("progress.json")
        return {**A.respond(ctx), **res}

    # ------------------------------------------------------- system ----
    @api.post("/api/system/install-desktop")
    def install_desktop():
        if sys.platform.startswith("win") or sys.platform == "darwin":
            raise HTTPException(400, "Plik .desktop jest tylko dla Linuxa")
        from .desktop import install_desktop_entry
        path = install_desktop_entry(APP_DIR)
        return {"ok": True, "path": str(path)}

    # ------------------------------------------- link, autostart, telefon ----
    def _access() -> dict:
        port = int(api.state.port)
        try:
            auto = autostart.status(A.base_dir)
        except Exception as e:  # noqa: BLE001
            auto = {"supported": False, "installed": False, "method": "", "path": "", "error": str(e)}
        return {"local_url": f"http://127.0.0.1:{port}/", "port": port, "autostart": auto,
                "remote": netaccess.remote_status(port)}

    @api.get("/api/system/access")
    def get_access():
        return _access()

    @api.post("/api/system/autostart")
    def set_autostart(payload: dict = Body(...)):
        try:
            if payload.get("on"):
                autostart.install(A.base_dir, start_now=False)  # serwer już działa: wystartuje sam od następnego logowania
            else:
                autostart.remove(A.base_dir)
        except Exception as e:  # noqa: BLE001
            raise HTTPException(400, str(e)) from None
        return _access()

    @api.post("/api/system/remote")
    def set_remote(payload: dict = Body(...)):
        port = int(api.state.port)
        try:
            netaccess.enable_remote(port) if payload.get("on") else netaccess.disable_remote(port)
        except Exception as e:  # noqa: BLE001
            raise HTTPException(400, str(e)) from None
        return _access()

    @api.post("/api/system/shutdown")
    def shutdown():
        import threading
        threading.Timer(0.5, lambda: os._exit(0)).start()
        return {"ok": True}

    # -------------------------------------------------------- statyczne ----
    if STATIC_DIR.exists():
        api.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

    @api.get("/")
    def index():
        return FileResponse(STATIC_DIR / "index.html", headers={"Cache-Control": "no-cache"})

    @api.get("/sw.js")
    def sw():
        return FileResponse(STATIC_DIR / "sw.js", media_type="application/javascript",
                            headers={"Cache-Control": "no-cache", "Service-Worker-Allowed": "/"})

    @api.get("/manifest.webmanifest")
    def manifest():
        return FileResponse(STATIC_DIR / "manifest.webmanifest", media_type="application/manifest+json")

    @api.get("/favicon.ico")
    def favicon():
        return FileResponse(STATIC_DIR / "icons" / "icon-192.png", media_type="image/png")

    return api
