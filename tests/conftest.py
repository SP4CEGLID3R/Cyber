import random
import sys
from datetime import datetime, timezone, timedelta
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from cyberquest.plan_gen import generate_plan  # noqa: E402

TZ = timezone(timedelta(hours=1))


def dt(y, m, d, h=12, mi=0, s=0):
    return datetime(y, m, d, h, mi, s, tzinfo=TZ)


@pytest.fixture
def plan():
    return generate_plan()


@pytest.fixture
def progress():
    from cyberquest.logic import empty_progress
    return empty_progress()


@pytest.fixture
def timelog():
    return {"active": None, "entries": []}


class Clock:
    def __init__(self, start):
        self.t = start

    def __call__(self):
        return self.t

    def tick(self, **kw):
        self.t = self.t + timedelta(**kw)

    def set(self, *args):
        self.t = dt(*args)


@pytest.fixture
def clock():
    return Clock(dt(2026, 11, 16, 18, 0))


@pytest.fixture
def client(tmp_path, clock):
    from fastapi.testclient import TestClient
    from cyberquest.server import create_app
    app = create_app(tmp_path, tmp_path / "data", rng=random.Random(1), clock=clock)
    c = TestClient(app)
    c.app_state = app.state.cq
    c.base = tmp_path
    return c
