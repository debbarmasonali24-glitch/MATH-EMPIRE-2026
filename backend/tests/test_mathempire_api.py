# Math Empire ERP API regression tests: auth, admissions, users/roles, content, tests+proctoring, messages, notifications, site designer, backup
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN = {"identifier": "chiragdebbarma005@gmail.com", "password": "chiragmath2026"}
TEST_EMAIL = "delivered@resend.dev"
CLEAN = {"apps": [], "users": [], "content": [], "tests": [], "messages": [], "roles": []}


def H(tok):
    return {"Authorization": f"Bearer {tok}"}


@pytest.fixture(scope="module")
def admin_tok():
    r = requests.post(f"{API}/auth/login", json=ADMIN, timeout=30)
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="module")
def course_id():
    r = requests.get(f"{API}/content/courses", timeout=30)
    assert r.status_code == 200 and r.json()
    return r.json()[0]["id"]


@pytest.fixture(scope="module")
def student(admin_tok, course_id):
    # admission -> approve -> student creds
    app = {"full_name": "TEST_Student " + uuid.uuid4().hex[:4], "dob": "2010-01-01", "gender": "Male", "phone": "9876543210",
           "email": TEST_EMAIL, "parent_name": "TEST_Parent", "parent_phone": "9876543211", "parent_email": TEST_EMAIL,
           "school": "TEST School", "class_level": "Class X", "board": "CBSE", "course_id": course_id, "address": "Agartala"}
    r = requests.post(f"{API}/applications", json=app, timeout=30)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["application_id"].startswith("ME-APP-") and "wa.me/919612160236" in d["whatsapp_url"]
    apps = requests.get(f"{API}/applications", params={"q": d["application_id"]}, headers=H(admin_tok)).json()
    assert len(apps) == 1
    aid = apps[0]["id"]
    CLEAN["apps"].append(aid)
    r = requests.post(f"{API}/applications/{aid}/remark", json={"remarks": "TEST remark"}, headers=H(admin_tok))
    assert r.status_code == 200
    r = requests.post(f"{API}/applications/{aid}/decision", json={"decision": "approved"}, headers=H(admin_tok), timeout=60)
    assert r.status_code == 200, r.text
    res = r.json()
    assert res["student_id"].startswith("ME-STU-") and res["temp_password"]
    r = requests.post(f"{API}/auth/login", json={"identifier": res["student_id"], "password": res["temp_password"]})
    assert r.status_code == 200, r.text
    tok = r.json()["token"]
    assert r.json()["user"]["must_change_password"] is True
    newpw = "TestPass#2026"
    r = requests.post(f"{API}/auth/change-password", json={"current_password": res["temp_password"], "new_password": newpw}, headers=H(tok))
    assert r.status_code == 200
    me = requests.get(f"{API}/auth/me", headers=H(tok)).json()
    CLEAN["users"].append(me["id"])
    assert me["must_change_password"] is False
    return {"tok": tok, "id": me["id"], "sid": res["student_id"], "aid": aid}


# ---- auth ----
class TestAuth:
    def test_admin_login_and_me(self, admin_tok):
        me = requests.get(f"{API}/auth/me", headers=H(admin_tok)).json()
        assert me["role"] == "super_admin" and me["role_name"] == "Advanced Admin"
        assert "password_hash" not in me

    def test_invalid_login(self):
        r = requests.post(f"{API}/auth/login", json={"identifier": "TEST_nouser@x.com", "password": "bad"})
        assert r.status_code == 401

    def test_bruteforce_lockout(self):
        ident = f"TEST_lock_{uuid.uuid4().hex[:6]}@x.com"
        codes = [requests.post(f"{API}/auth/login", json={"identifier": ident, "password": "bad"}).status_code for _ in range(6)]
        assert codes[:5] == [401] * 5 and codes[5] == 429, codes

    def test_unauth(self):
        assert requests.get(f"{API}/auth/me").status_code == 401


# ---- public site ----
class TestPublic:
    def test_site_public(self):
        d = requests.get(f"{API}/site/public").json()
        slugs = {p["slug"] for p in d["pages"]}
        assert {"home", "about", "achievers", "achievements", "videos", "gallery", "books", "contact"} <= slugs
        assert d["settings"]["logo_url"] == "/brand/logo.png"

    def test_stats(self, admin_tok):
        d = requests.get(f"{API}/stats", headers=H(admin_tok)).json()
        assert "applications_pending" in d and "cancelled_exams" in d

    def test_application_validation(self, course_id):
        r = requests.post(f"{API}/applications", json={"full_name": "TEST_x", "dob": "", "gender": "", "phone": "12", "email": "bad",
                                                       "parent_name": "p", "parent_phone": "1", "school": "s", "class_level": "X",
                                                       "board": "CBSE", "course_id": course_id, "address": "a"})
        assert r.status_code == 400


# ---- admissions ----
class TestAdmissions:
    def test_student_flow(self, student, admin_tok):
        prof = requests.get(f"{API}/my/profile", headers=H(student["tok"])).json()
        assert prof["course"] and prof["user"]["student_id"] == student["sid"]
        assert prof["user"]["course_id"] == prof["course"]["id"]

    def test_reject_and_delete(self, admin_tok, course_id):
        app = {"full_name": "TEST_Reject", "dob": "2010-01-01", "gender": "F", "phone": "9876543210", "email": TEST_EMAIL,
               "parent_name": "P", "parent_phone": "9876543211", "school": "S", "class_level": "X", "board": "CBSE",
               "course_id": course_id, "address": "A"}
        appid = requests.post(f"{API}/applications", json=app).json()["application_id"]
        aid = requests.get(f"{API}/applications", params={"q": appid}, headers=H(admin_tok)).json()[0]["id"]
        r = requests.post(f"{API}/applications/{aid}/decision", json={"decision": "rejected", "remarks": "TEST"}, headers=H(admin_tok), timeout=60)
        assert r.status_code == 200 and r.json()["status"] == "Rejected"
        r = requests.post(f"{API}/applications/{aid}/decision", json={"decision": "approved"}, headers=H(admin_tok))
        assert r.status_code == 400
        assert requests.delete(f"{API}/applications/{aid}", headers=H(admin_tok)).status_code == 200
        assert requests.get(f"{API}/applications", params={"q": appid}, headers=H(admin_tok)).json() == []


# ---- staff users & roles ----
class TestStaff:
    def _mk(self, admin_tok, role):
        r = requests.post(f"{API}/users", json={"name": f"TEST_{role}", "email": f"test_{role}_{uuid.uuid4().hex[:6]}@example.com",
                                                "role": role}, headers=H(admin_tok), timeout=60)
        assert r.status_code == 200, r.text
        u = r.json()
        CLEAN["users"].append(u["id"])
        assert u["support_alias"] == f"mathempire{role}@support.in"
        tok = requests.post(f"{API}/auth/login", json={"identifier": u["email"], "password": u["temp_password"]}).json()["token"]
        return u, tok

    def test_teacher_crud_and_perms(self, admin_tok):
        u, tok = self._mk(admin_tok, "teacher")
        me = requests.get(f"{API}/auth/me", headers=H(tok)).json()
        assert me["role_name"] == "Teacher" and "manage_users" not in me["permissions"]
        assert requests.get(f"{API}/users", params={"role": "staff"}, headers=H(tok)).status_code == 403
        r = requests.put(f"{API}/users/{u['id']}", json={"name": "TEST_teacher_edited"}, headers=H(admin_tok))
        assert r.status_code == 200 and r.json()["name"] == "TEST_teacher_edited"
        r = requests.post(f"{API}/users/{u['id']}/reset-password", headers=H(admin_tok), timeout=60)
        assert r.status_code == 200 and r.json()["temp_password"]
        assert requests.delete(f"{API}/users/{u['id']}", headers=H(admin_tok)).status_code == 200
        assert requests.get(f"{API}/auth/me", headers=H(tok)).status_code == 401

    def test_management_cannot_approve(self, admin_tok):
        u, tok = self._mk(admin_tok, "management")
        r = requests.post(f"{API}/applications/xxx/decision", json={"decision": "approved"}, headers=H(tok))
        assert r.status_code == 403

    def test_roles_crud(self, admin_tok):
        key = f"test_role_{uuid.uuid4().hex[:5]}"
        r = requests.post(f"{API}/roles", json={"name": "TEST Role", "key": key, "permissions": ["manage_gallery", "bogus"]}, headers=H(admin_tok))
        assert r.status_code == 200 and r.json()["permissions"] == ["manage_gallery"]
        r = requests.put(f"{API}/roles/{key}", json={"name": "TEST Role2", "permissions": ["manage_books"]}, headers=H(admin_tok))
        assert r.json()["permissions"] == ["manage_books"]
        assert requests.delete(f"{API}/roles/{key}", headers=H(admin_tok)).status_code == 200
        assert requests.delete(f"{API}/roles/teacher", headers=H(admin_tok)).status_code == 400


# ---- content CRUD ----
class TestContent:
    @pytest.mark.parametrize("kind", ["courses", "videos", "gallery", "achievers", "achievements", "books", "testimonials", "materials", "questionPapers"])
    def test_crud(self, admin_tok, kind):
        r = requests.post(f"{API}/content/{kind}", json={"title": f"TEST_{kind}", "name": f"TEST_{kind}",
                                                         "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"}, headers=H(admin_tok))
        assert r.status_code == 200, r.text
        iid = r.json()["id"]
        r = requests.put(f"{API}/content/{kind}/{iid}", json={"title": f"TEST_{kind}_upd"}, headers=H(admin_tok))
        assert r.status_code == 200 and r.json()["title"] == f"TEST_{kind}_upd"
        lst = requests.get(f"{API}/content/{kind}").json() if kind not in ("materials", "questionPapers") else \
            requests.get(f"{API}/content/{kind}", headers=H(admin_tok)).json()
        assert any(x["id"] == iid for x in lst)
        assert requests.delete(f"{API}/content/{kind}/{iid}", headers=H(admin_tok)).status_code == 200
        assert requests.delete(f"{API}/content/{kind}/{iid}", headers=H(admin_tok)).status_code == 404

    def test_private_papers_need_login(self):
        assert requests.get(f"{API}/content/questionPapers").status_code == 401

    def test_upload_image(self, admin_tok):
        png = bytes.fromhex("89504E470D0A1A0A0000000D49484452000000010000000108060000001F15C4890000000D4944415478DA63F8CFC0F01F0005000201E2A8DF7E0000000049454E44AE426082")
        r = requests.post(f"{API}/files/upload", files={"file": ("t.png", png, "image/png")}, headers=H(admin_tok), timeout=60)
        assert r.status_code == 200, r.text
        g = requests.get(f"{BASE_URL}{r.json()['url']}", timeout=60)
        assert g.status_code == 200 and g.content[:4] == png[:4]
        r = requests.post(f"{API}/files/upload?private=true", files={"file": ("p.pdf", b"%PDF-1.4 test", "application/pdf")}, headers=H(admin_tok), timeout=60)
        assert r.status_code == 200
        assert requests.get(f"{BASE_URL}{r.json()['url']}").status_code == 401


# ---- tests / proctoring ----
class TestExams:
    def test_parse(self, admin_tok):
        r = requests.post(f"{API}/tests/parse", json={"questions_text": "1. What is 2+2?\nA) 3\nB) 4\nC) 5\nD) 6\n2. What is 3*3?\nA) 6\nB) 9",
                                                      "answer_key_text": "1-B, 2-B", "marks_each": 2}, headers=H(admin_tok))
        assert r.status_code == 200
        qs = r.json()["questions"]
        assert len(qs) == 2 and qs[0]["options"] == ["3", "4", "5", "6"] and qs[0]["answer"] == 1 and qs[1]["answer"] == 1

    def test_full_exam_flow(self, admin_tok, student, course_id):
        qs = requests.post(f"{API}/tests/parse", json={"questions_text": "1. What is 2+2?\nA) 3\nB) 4\nC) 5\nD) 6",
                                                       "answer_key_text": "1-B"}, headers=H(admin_tok)).json()["questions"]
        r = requests.post(f"{API}/tests", json={"title": "TEST_Exam", "course_id": course_id, "duration_min": 10, "published": True,
                                                "questions": qs}, headers=H(admin_tok))
        assert r.status_code == 200
        tid = r.json()["id"]
        CLEAN["tests"].append(tid)
        st = H(student["tok"])
        assert any(t["id"] == tid for t in requests.get(f"{API}/tests", headers=st).json())
        r = requests.post(f"{API}/tests/{tid}/start", headers=st)
        assert r.status_code == 200 and "answer" not in r.json()["test"]["questions"][0]
        # violation
        r = requests.post(f"{API}/tests/{tid}/violation", json={"reason": "TEST copy attempt"}, headers=st, timeout=60)
        assert r.json()["status"] == "cancelled"
        assert requests.post(f"{API}/tests/{tid}/start", headers=st).status_code == 403
        notes = requests.get(f"{API}/notifications", headers=st).json()["items"]
        assert any(n["type"] == "exam_warning" for n in notes)
        canc = requests.get(f"{API}/submissions/cancelled", headers=H(admin_tok)).json()
        sub = next(s for s in canc if s["test_id"] == tid)
        anotes = requests.get(f"{API}/notifications", params={"unread": True}, headers=H(admin_tok)).json()["items"]
        assert any(n["type"] == "exam_cancelled" and n["data"].get("submission_id") == sub["id"] for n in anotes)
        # student cannot restore
        assert requests.post(f"{API}/submissions/{sub['id']}/restore", headers=st).status_code == 403
        assert requests.post(f"{API}/submissions/{sub['id']}/restore", headers=H(admin_tok)).status_code == 200
        r = requests.post(f"{API}/tests/{tid}/start", headers=st)
        assert r.status_code == 200 and r.json()["submission"]["attempt"] == 2
        r = requests.post(f"{API}/tests/{tid}/submit", json={"answers": {qs[0]["id"]: 1}}, headers=st)
        assert r.status_code == 200 and r.json()["score"] == 1 and r.json()["status"] == "graded"
        assert requests.post(f"{API}/tests/{tid}/start", headers=st).status_code == 400

    def test_student_cannot_create_test(self, student):
        assert requests.post(f"{API}/tests", json={"title": "TEST_x"}, headers=H(student["tok"])).status_code == 403


# ---- messages & notifications ----
class TestMessaging:
    def test_messages(self, admin_tok, student, course_id):
        r = requests.post(f"{API}/messages", json={"to_type": "group", "to_id": course_id, "body": "TEST_group msg"}, headers=H(admin_tok))
        assert r.status_code == 200
        gid = r.json()["id"]
        r = requests.post(f"{API}/messages", json={"to_type": "student", "to_id": student["id"], "body": "TEST_direct"}, headers=H(admin_tok))
        assert r.status_code == 200
        did = r.json()["id"]
        r = requests.post(f"{API}/messages", json={"to_type": "all_students", "body": "TEST_all"}, headers=H(admin_tok))
        allid = r.json()["id"]
        st = H(student["tok"])
        mine = {m["id"] for m in requests.get(f"{API}/messages", headers=st).json()}
        assert {gid, did, allid} <= mine
        r = requests.post(f"{API}/messages", json={"to_type": "staff", "body": "TEST_from student"}, headers=st)
        assert r.status_code == 200
        sid = r.json()["id"]
        assert requests.post(f"{API}/messages", json={"to_type": "all_students", "body": "x"}, headers=st).status_code == 403
        assert requests.delete(f"{API}/messages/{gid}", headers=st).status_code == 403
        for m in (gid, did, allid, sid):
            assert requests.delete(f"{API}/messages/{m}", headers=H(admin_tok)).status_code == 200

    def test_notifications(self, admin_tok, student):
        r = requests.post(f"{API}/notifications/broadcast", json={"title": "TEST_broadcast", "body": "b"}, headers=H(admin_tok))
        assert r.status_code == 200 and r.json()["sent"] >= 1
        st = H(student["tok"])
        items = requests.get(f"{API}/notifications", headers=st).json()["items"]
        n = next(i for i in items if i["title"] == "TEST_broadcast")
        requests.post(f"{API}/notifications/read", json={"ids": [n["id"]]}, headers=st)
        items = requests.get(f"{API}/notifications", headers=st).json()["items"]
        assert next(i for i in items if i["id"] == n["id"])["read"] is True
        requests.delete(f"{API}/notifications/{n['id']}", headers=st)
        assert not any(i["id"] == n["id"] for i in requests.get(f"{API}/notifications", headers=st).json()["items"])
        assert requests.post(f"{API}/notifications/broadcast", json={"title": "x"}, headers=st).status_code == 403


# ---- designer (non-destructive: draft save -> restore original draft) ----
class TestDesigner:
    def test_draft_roundtrip(self, admin_tok):
        orig = requests.get(f"{API}/site/draft", headers=H(admin_tok)).json()["draft"]
        mod = {"settings": orig["settings"], "pages": orig["pages"] + [{"slug": "test-page", "title": "TEST Page", "published": True, "sections": []}]}
        assert requests.put(f"{API}/site/draft", json=mod, headers=H(admin_tok)).status_code == 200
        d = requests.get(f"{API}/site/draft", headers=H(admin_tok)).json()["draft"]
        assert any(p["slug"] == "test-page" for p in d["pages"])
        bad = {"settings": orig["settings"], "pages": [p for p in orig["pages"] if p["slug"] != "home"]}
        assert requests.put(f"{API}/site/draft", json=bad, headers=H(admin_tok)).status_code == 400
        assert requests.put(f"{API}/site/draft", json=orig, headers=H(admin_tok)).status_code == 200
        assert requests.get(f"{API}/site/versions", headers=H(admin_tok)).status_code == 200
        r = requests.post(f"{API}/site/themes", json={"name": "TEST theme", "theme": {"gold": "#D4AF37"}}, headers=H(admin_tok))
        assert r.status_code == 200
        assert requests.delete(f"{API}/site/themes/{r.json()['id']}", headers=H(admin_tok)).status_code == 200

    def test_designer_requires_perm(self, student):
        assert requests.get(f"{API}/site/draft", headers=H(student["tok"])).status_code == 403


class TestBackup:
    def test_backup(self, admin_tok, student):
        r = requests.get(f"{API}/admin/backup", headers=H(admin_tok), timeout=60)
        assert r.status_code == 200 and "users" in r.json()["collections"]
        assert all("password_hash" not in u for u in r.json()["collections"]["users"])
        assert requests.get(f"{API}/admin/backup", headers=H(student["tok"])).status_code == 403


@pytest.fixture(scope="module", autouse=True)
def _cleanup():
    yield
    tok = requests.post(f"{API}/auth/login", json=ADMIN).json()["token"]
    for t in CLEAN["tests"]:
        requests.delete(f"{API}/tests/{t}", headers=H(tok))
    for a in CLEAN["apps"]:
        requests.delete(f"{API}/applications/{a}", headers=H(tok))
    for u in CLEAN["users"]:
        requests.delete(f"{API}/users/{u}", headers=H(tok))
