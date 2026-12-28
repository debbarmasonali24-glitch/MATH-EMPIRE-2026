/**
 * Real device biometric / fingerprint authentication helper for Math Empire.
 * - Inside Android APK (Capacitor + @capgo/capacitor-native-biometric): triggers the
 *   native Android BiometricPrompt (built-in phone fingerprint / face unlock) every time.
 * - Inside mobile/desktop browsers: triggers WebAuthn platform biometrics
 *   (Android Chrome fingerprint, iPhone Touch/Face ID, Windows Hello) every time.
 * Never fakes a pass when cancelled, unavailable, or failed.
 */

function b64ToBuf(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bufToB64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export async function verifyAdminBiometric(user = {}) {
  // 1. Native Android Capacitor BiometricPrompt (opens phone's built-in fingerprint dialog)
  const nativeBio = typeof window !== "undefined" ? window.Capacitor?.Plugins?.NativeBiometric : null;
  if (nativeBio) {
    try {
      const avail = await nativeBio.isAvailable();
      if (!avail?.isAvailable) {
        return {
          ok: false,
          error: "Phone fingerprint is not set up in Android Settings. Use your Master Code instead.",
        };
      }
      await nativeBio.verifyIdentity({
        reason: "Verify your phone fingerprint to open this Math Empire account",
        title: "Math Empire Fingerprint Verification",
        subtitle: user?.name ? `Admin: ${user.name}` : "Advanced Admin Only",
        description: "Touch your phone's built-in fingerprint sensor to continue",
        useFallback: true,
        maxAttempts: 3,
      });
      return { ok: true, method: "native_biometric" };
    } catch (err) {
      return {
        ok: false,
        error: err?.message || "Phone fingerprint verification was cancelled or failed.",
      };
    }
  }

  // 2. Web Browser / Chrome on Android / Safari / Windows Hello (WebAuthn)
  if (typeof window === "undefined" || !window.PublicKeyCredential || !navigator.credentials) {
    return {
      ok: false,
      error: "Built-in phone fingerprint sensor is not exposed in this browser. Enter your Master Code below.",
    };
  }

  const credKey = `me_admin_bio_cred_${user?.id || "admin"}`;
  const savedCredId = localStorage.getItem(credKey);

  // If credential already registered on this phone/browser, prompt with get() every single time
  if (savedCredId) {
    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [
            {
              id: b64ToBuf(savedCredId),
              type: "public-key",
              transports: ["internal", "hybrid"],
            },
          ],
          userVerification: "required",
          timeout: 60000,
        },
      });
      if (assertion?.rawId) {
        return { ok: true, method: "webauthn_get" };
      }
    } catch (err) {
      // Only re-register if browser lost the old credential; if user cancelled, stop cleanly
      if (err?.name !== "InvalidStateError" && err?.name !== "NotFoundError") {
        return {
          ok: false,
          error:
            err?.name === "NotAllowedError"
              ? "Fingerprint prompt was cancelled or timed out. Tap Scan Fingerprint again or use your Master Code."
              : err?.message || "Biometric verification failed. Use your Master Code.",
        };
      }
      localStorage.removeItem(credKey);
    }
  }

  // First-time registration on this device (opens built-in fingerprint / screen lock prompt)
  try {
    const avail = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.().catch(() => true);
    if (avail === false) {
      return {
        ok: false,
        error: "No built-in fingerprint or device lock detected here. Enter your Master Code below.",
      };
    }
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const uidBytes = new TextEncoder().encode(String(user?.id || "super_admin"));
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: "Math Empire Admin Scanner" },
        user: {
          id: uidBytes,
          name: user?.email || "admin@mathempire",
          displayName: user?.name || "Advanced Admin",
        },
        pubKeyCredParams: [
          { alg: -7, type: "public-key" },
          { alg: -257, type: "public-key" },
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "preferred",
        },
        timeout: 60000,
      },
    });
    if (cred?.rawId) {
      localStorage.setItem(credKey, bufToB64(cred.rawId));
      return { ok: true, method: "webauthn_create" };
    }
    return { ok: false, error: "Fingerprint verification did not return a credential." };
  } catch (err) {
    return {
      ok: false,
      error:
        err?.name === "NotAllowedError"
          ? "Fingerprint prompt was cancelled or blocked. Tap again or use your Master Code."
          : err?.message || "Built-in fingerprint not available — enter Master Code instead.",
    };
  }
}
