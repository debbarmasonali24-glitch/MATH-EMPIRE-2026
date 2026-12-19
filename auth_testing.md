# Auth testing notes
- Bearer-token auth (stored in localStorage `me_token`), bcrypt hashes in `users.password_hash`.
- Brute force: 1 failed attempts per ip+identifier → 30 sec lock (collection login_attempts).
- New accounts have must_change_password=true → frontend redirects to /change-password.
- curl: TOKEN=$(curl -s -X POST $API/api/auth/login -H 'Content-Type: application/json' -d '{"identifier":"chiragdebbarma005@gmail.com","password":"MathEmpire@2026"}' | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")
