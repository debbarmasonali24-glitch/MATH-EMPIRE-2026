# Extra regression: forgot/reset password, teacher perms & forced change, student CRUD, groups, RBAC 403s, logs, edge cases
import os
import uuid
import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN = {"identifier": "chiragdebbarma005@gmail.com", "password": "chiragmath2026"}
CLEAN = {"users": [], "tests": [], "content": []}


def H(t):
    return {"Authorization": f"Bearer {t}"}


def _db():
    env = dict(l.strip().split("=", 1) for l in open("/app/backend/.env") if "=" in l)
    return MongoClient(env["MONGO_URL"].strip('"'))[env["DB_NAME"].strip('"')]


@pytest.fixture(scope="module")
def admin():
    r = requests.post(f"{API}/auth/login", json=ADMIN, timeout=30)
    assert r.status_code == 200
    return r.json()["token"]


@pytest.fixture(scope="module")
def courses():
    c = requests.get(f"{API}/content/courses").json()
    assert len(c) >= 2, "need 2 courses"
    return c


@pytest.fixture(scope="module")
def stu(admin, courses):
    r = requests.post(f"{API}/users", json={"name": "TEST_ManualStu", "role": "student", "course_id": courses[0]["id"],
                                            "email": ""}, headers=H(admin), timeout=60)
    assert r.status_code == 200, r.text
    u = r.json()
    CLEAN["users"].append(u["id"])
    assert u["student_id"].startswith("ME-STU-")
    tok = requests.post(f"{API}/auth/login", json={"identifier": u["student_id"], "password": u["temp_password"]}).json()["token"]
    return {"u": u, "tok": tok}


class TestPasswordFlows:
    def test_forgot_generic(self):
        a = requests.post(f"{API}/auth/forgot-password", json={"identifier": "TEST_none@x.com"}).json()
        b = requests.post(f"{API}/auth/forgot-password", json={"identifier": "ME-STU-0000-0000"}).json()
        assert a["message"] == b["message"] and a["ok"]

    def test_reset_with_token(self, admin):
        email = f"test_t_{uuid.uuid4().hex[:6]}@example.com"
        u = requests.post(f"{API}/users", json={"name": "TEST_rt", "email": email, "role": "teacher"}, headers=H(admin), timeout=60).json()
        CLEAN["users"].append(u["id"])
        requests.post(f"{API}/auth/forgot-password", json={"identifier": email}, timeout=60)
        tok = _db().password_reset_tokens.find_one({"user_id": u["id"]}, sort=[("expires_at", -1)])["token"]
        r = requests.post(f"{API}/auth/reset-password", json={"token": tok, "new_password": "NewPass#2026"})
        assert r.status_code == 200
        assert requests.post(f"{API}/auth/reset-password", json={"token": tok, "new_password": "NewPass#2027"}).status_code == 400
        r = requests.post(f"{API}/auth/login", json={"identifier": email, "password": "NewPass#2026"})
        assert r.status_code == 200 and r.json()["user"]["must_change_password"] is False

    def test_bad_token(self):
        assert requests.post(f"{API}/auth/reset-password", json={"token": "nope", "new_password": "NewPass#2026"}).status_code == 400

    def test_short_password(self, stu):
        r = requests.post(f"{API}/auth/change-password", json={"current_password": stu["u"]["temp_password"], "new_password": "x"}, headers=H(stu["tok"]))
        assert r.status_code == 422


class TestStudentMgmt:
    def test_edit_move_course_reset_delete(self, admin, stu, courses):
        uid = stu["u"]["id"]
        r = requests.put(f"{API}/users/{uid}", json={"course_id": courses[1]["id"]}, headers=H(admin))
        assert r.status_code == 200 and r.json()["course_id"] == courses[1]["id"]
        members = requests.get(f"{API}/groups/{courses[1]['id']}/members", headers=H(admin)).json()
        assert any(m["id"] == uid for m in members)
        g = {x["id"]: x for x in requests.get(f"{API}/groups", headers=H(admin)).json()}
        assert g[courses[1]["id"]]["members"] >= 1
        r = requests.post(f"{API}/users/{uid}/reset-password", headers=H(admin))
        assert r.status_code == 200
        assert requests.post(f"{API}/auth/login", json={"identifier": stu["u"]["student_id"], "password": r.json()["temp_password"]}).status_code == 200
        # move back
        requests.put(f"{API}/users/{uid}", json={"course_id": courses[0]["id"]}, headers=H(admin))

    def test_student_rbac(self, stu):
        st = H(stu["tok"])
        for m, p in [("get", "/users"), ("get", "/applications"), ("get", "/stats"), ("get", "/groups"), ("get", "/logs"),
                     ("get", "/roles"), ("get", "/submissions/cancelled"), ("post", "/content/videos")]:
            r = getattr(requests, m)(f"{API}{p}", headers=st, json={} if m == "post" else None)
            assert r.status_code == 403, (p, r.status_code)

    def test_content_filtered_by_course(self, admin, stu, courses):
        ids = []
        for c in courses[:2]:
            r = requests.post(f"{API}/content/materials", json={"title": f"TEST_mat_{c['id'][:4]}", "course_id": c["id"]}, headers=H(admin))
            ids.append(r.json()["id"])
        got = {x["id"] for x in requests.get(f"{API}/content/materials", headers=H(stu["tok"])).json()}
        try:
            assert ids[0] in got and ids[1] not in got
        finally:
            for i in ids:
                requests.delete(f"{API}/content/materials/{i}", headers=H(admin))


class TestTeacher:
    def test_teacher_perms_and_message_delete(self, admin, stu, courses):
        email = f"test_teach_{uuid.uuid4().hex[:6]}@example.com"
        u = requests.post(f"{API}/users", json={"name": "TEST_Teacher", "email": email, "role": "teacher"}, headers=H(admin), timeout=60).json()
        CLEAN["users"].append(u["id"])
        r = requests.post(f"{API}/auth/login", json={"identifier": email, "password": u["temp_password"]})
        assert r.json()["user"]["must_change_password"] is True
        t = r.json()["token"]
        assert requests.get(f"{API}/site/draft", headers=H(t)).status_code == 403
        assert requests.get(f"{API}/admin/backup", headers=H(t)).status_code == 403
        assert requests.post(f"{API}/roles", json={"name": "TEST_x"}, headers=H(t)).status_code == 403
        assert requests.get(f"{API}/applications", headers=H(t)).status_code == 200
        m = requests.post(f"{API}/messages", json={"to_type": "staff", "body": "TEST_hello"}, headers=H(stu["tok"])).json()
        rep = requests.post(f"{API}/messages", json={"to_type": "student", "to_id": stu["u"]["id"], "body": "TEST_reply",
                                                     "reply_to_id": m["id"]}, headers=H(t))
        assert rep.status_code == 200
        assert requests.delete(f"{API}/messages/{m['id']}", headers=H(stu["tok"])).status_code == 403
        assert requests.delete(f"{API}/messages/{m['id']}", headers=H(t)).status_code == 200
        assert requests.delete(f"{API}/messages/{rep.json()['id']}", headers=H(t)).status_code == 200


class TestEdge:
    def test_submit_invalid_answer_type(self, admin, stu, courses):
        qs = requests.post(f"{API}/tests/parse", json={"questions_text": "1. What is 2+2?\nA) 3\nB) 4\nC) 5\nD) 6",
                                                       "answer_key_text": "1-B"}, headers=H(admin)).json()["questions"]
        tid = requests.post(f"{API}/tests", json={"title": "TEST_Edge", "course_id": courses[0]["id"], "published": True,
                                                  "questions": qs}, headers=H(admin)).json()["id"]
        CLEAN["tests"].append(tid)
        assert requests.post(f"{API}/tests/{tid}/start", headers=H(stu["tok"])).status_code == 200
        r = requests.post(f"{API}/tests/{tid}/submit", json={"answers": {qs[0]["id"]: "abc"}}, headers=H(stu["tok"]))
        assert r.status_code in (200, 400, 422), f"server error {r.status_code}"

    def test_logs(self, admin):
        r = requests.get(f"{API}/logs", params={"q": "login"}, headers=H(admin))
        assert r.status_code == 200 and isinstance(r.json(), list) and len(r.json()) > 0

    def test_unknown_kind(self, admin):
        assert requests.get(f"{API}/content/users").status_code == 404


@pytest.fixture(scope="module", autouse=True)
def _cleanup():
    yield
    tok = requests.post(f"{API}/auth/login", json=ADMIN).json()["token"]
    for t in CLEAN["tests"]:
        requests.delete(f"{API}/tests/{t}", headers=H(tok))
    for u in CLEAN["users"]:
        requests.delete(f"{API}/users/{u}", headers=H(tok))
