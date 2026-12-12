// js/league12_pin.js
// PIN-védelem és automatikus inaktivitási zárolás nyilvános helyen történő rögzítéshez.
// Visszafelé kompatibilis: önálló modul, a meglévő nézetek és adatbetöltés nélkül is biztonságos.

const PDL_PIN_CFG = Object.freeze({
  defaultPin: "1234",
  idleTimeoutMs: 5 * 60 * 1000, // 5 perc tétlenség után automatikus zárolás
  pinStorageKey: "pdl_pin_code_v1",
  draftStorageKey: "pdl_pin_draft_v1"
});

const pdlPinState = {
  unlocked: false,
  pin: pdlReadPin(),
  lastActivityAt: Date.now(),
  timerId: null,
  draftData: pdlReadDraft()
};

function pdlReadPin() {
  try {
    return localStorage.getItem(PDL_PIN_CFG.pinStorageKey) || PDL_PIN_CFG.defaultPin;
  } catch {
    return PDL_PIN_CFG.defaultPin;
  }
}

function pdlSetPin(newPin) {
  const clean = String(newPin || "").trim();
  if (!/^\d{4,8}$/.test(clean)) return false;
  pdlPinState.pin = clean;
  try {
    localStorage.setItem(PDL_PIN_CFG.pinStorageKey, clean);
  } catch {}
  return true;
}

function pdlReadDraft() {
  try {
    const raw = localStorage.getItem(PDL_PIN_CFG.draftStorageKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function pdlSaveDraft(draftObj) {
  pdlPinState.draftData = draftObj;
  try {
    localStorage.setItem(PDL_PIN_CFG.draftStorageKey, JSON.stringify(draftObj));
  } catch {}
}

function pdlLockNow() {
  pdlPinState.unlocked = false;
  if (pdlPinState.timerId) {
    clearTimeout(pdlPinState.timerId);
    pdlPinState.timerId = null;
  }
}

function pdlResetIdleTimer(onAutoLock) {
  if (pdlPinState.timerId) {
    clearTimeout(pdlPinState.timerId);
  }
  if (!pdlPinState.unlocked) return;
  pdlPinState.timerId = setTimeout(() => {
    pdlLockNow();
    if (typeof onAutoLock === "function") onAutoLock();
  }, PDL_PIN_CFG.idleTimeoutMs);
}

function pdlTouchActivity(draftObj, onAutoLock) {
  pdlPinState.lastActivityAt = Date.now();
  if (draftObj !== undefined) pdlSaveDraft(draftObj);
  pdlResetIdleTimer(onAutoLock);
}

function pdlUnlock(pinAttempt, onAutoLock) {
  if (String(pinAttempt || "").trim() === String(pdlPinState.pin)) {
    pdlPinState.unlocked = true;
    pdlPinState.lastActivityAt = Date.now();
    pdlResetIdleTimer(onAutoLock);
    return true;
  }
  return false;
}
