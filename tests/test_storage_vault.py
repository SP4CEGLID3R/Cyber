import json
from datetime import date, datetime, timedelta

import pytest

from cyberquest.storage import Store, atomic_write_json
from cyberquest.vault import Vault, VaultError, extract_tags, parse_frontmatter, set_frontmatter_key


def test_atomic_write_and_no_temp_left(tmp_path):
    p = tmp_path / "a.json"
    atomic_write_json(p, {"x": "ż"})
    assert json.loads(p.read_text(encoding="utf-8")) == {"x": "ż"}
    assert [f.name for f in tmp_path.iterdir()] == ["a.json"]


def test_store_defaults_and_corruption(tmp_path):
    st = Store(tmp_path)
    assert st.read("plan.json", lambda: {"a": 1}) == {"a": 1}
    (tmp_path / "progress.json").write_text("{zepsute", encoding="utf-8")
    st2 = Store(tmp_path)
    assert st2.read("progress.json", lambda: {"ok": True}) == {"ok": True}
    assert any(f.name.startswith("progress.json.broken") for f in tmp_path.iterdir())


def test_backups_keep_last_10(tmp_path):
    st = Store(tmp_path)
    st.write("plan.json", {"v": 1})
    st.write("settings.json", {"v": 1})
    t = datetime(2026, 1, 1)
    for i in range(13):
        st.backup(now=t + timedelta(minutes=i))
    b = st.list_backups()
    assert len(b) == 10 and b[0].name == "20260101-000300"
    assert sorted(f.name for f in b[-1].iterdir()) == ["plan.json", "settings.json"]
    st.backup(now=t + timedelta(minutes=12))  # ta sama sekunda → unikalna nazwa
    assert len(st.list_backups()) == 10


def test_frontmatter_and_tags():
    text = "---\ntags: [pojecie, sieci]\nplan_day: t3-pon\n---\n# TCP #handshake\n```\n#nie-tag\n```\nKod `#też-nie` i #linux/sieci"
    fm, body = parse_frontmatter(text)
    assert fm["plan_day"] == "t3-pon" and body.startswith("# TCP")
    assert extract_tags(text) == ["pojecie", "sieci", "handshake", "linux/sieci"]
    t2 = set_frontmatter_key("bez fm", "plan_day", "t1-pon")
    assert parse_frontmatter(t2)[0] == {"plan_day": "t1-pon"}
    assert parse_frontmatter("---\ntags:\n  - a\n  - b\n---\nx")[0] == {"tags": ["a", "b"]}


def test_vault_ops(tmp_path):
    v = Vault("vault", tmp_path)
    v.ensure()
    assert (tmp_path / "vault" / "30-Writeupy").is_dir()
    n = v.create(None, "Lame", "writeup", "t8-sob", date(2026, 1, 2))
    assert n["path"] == "30-Writeupy/Lame.md"
    assert v.create(None, "Lame", "writeup")["path"] == "30-Writeupy/Lame 2.md"
    r = v.read(n["path"])
    assert r["plan_day"] == "t8-sob" and "writeup" in r["tags"]
    v.write("10-Pojecia/DNS.md", "# DNS\nRekord A i #sieci\n")
    assert [x["path"] for x in v.search("rekord a")] == ["10-Pojecia/DNS.md"]
    assert [x["path"] for x in v.search("#sieci")] == ["10-Pojecia/DNS.md"]
    assert v.search("brak-takiego") == []
    assert {t["tag"] for t in v.all_tags()} >= {"sieci", "writeup"}
    assert [x["path"] for x in v.notes_for_days({"t8-sob"})] == ["30-Writeupy/Lame.md"]
    v.set_plan_day("10-Pojecia/DNS.md", "t3-pon")
    assert v.read("10-Pojecia/DNS.md")["plan_day"] == "t3-pon"
    new = v.rename("10-Pojecia/DNS.md", "10-Pojecia/DNS-rekordy")
    assert new == "10-Pojecia/DNS-rekordy.md"
    v.delete(new)
    assert (tmp_path / "vault" / ".trash" / "DNS-rekordy.md").exists()
    tree = v.tree()
    assert ".trash" not in [c["name"] for c in tree["children"]]
    for bad in ["../x.md", "/etc/passwd", ".obsidian/x.md"]:
        with pytest.raises(VaultError):
            v.read(bad)
    with pytest.raises(VaultError):
        v.write("a.txt", "x")


def test_journal_file(tmp_path):
    v = Vault(tmp_path / "v")
    v.ensure()
    p = v.write_journal({"did": "Bandit", "learned": "find", "hard": "-", "next": "Bandit 5"}, date(2026, 11, 18), "LAB", "t1-pon")
    assert p == "00-Dziennik/2026-11-18.md"
    v.write_journal({"did": "Druga", "next": "x"}, date(2026, 11, 18))
    text = (tmp_path / "v" / p).read_text(encoding="utf-8")
    assert text.count("## Sesja") == 2 and "### Następny krok\nBandit 5" in text and "plan_day: t1-pon" in text
