'use strict';
(() => {
  const motion = document.querySelector('#motion-control');
  const video = document.querySelector('#light');
  const still = document.querySelector('#still');
  const form = document.querySelector('#signup-form');
  const email = document.querySelector('#email');
  const submit = document.querySelector('#signup-submit');
  const status = form.querySelector('.form-status');
  const config = window.IOLEIA_SIGNUP;
  const ready = config && typeof config.endpoint === 'string' &&
    /^https:\/\/[a-z0-9]+\.execute-api\.ca-central-1\.amazonaws\.com\/early-access$/.test(config.endpoint) &&
    config.consentVersion === 'ioleia-early-access-v4-2026-11-02';
  let submitting = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  let explicitlyPaused = false, interactionPaused = false, focusPaused = false, visible = true, failed = false, autoplayBlocked = false;
  const userPaused = () => explicitlyPaused || interactionPaused || autoplayBlocked;
  const blocked = () => reduced.matches || document.hidden || !visible || userPaused() || focusPaused;
  function syncMotion() {
    if (failed || reduced.matches) {
      video.pause();
      video.hidden = true;
      video.classList.remove('playing');
      still.hidden = false;
      motion.hidden = true;
      return;
    }
    motion.hidden = false;
    const paused = userPaused();
    motion.setAttribute('aria-pressed', String(paused));
    motion.textContent = paused ? 'Resume motion' : 'Pause motion';
    if (blocked()) {video.pause();return;}
    if (!video.getAttribute('src')) video.src = './assets/light-loop.mp4';
    video.hidden = false;
    video.play().catch(error => { if (error.name === 'NotAllowedError' && !blocked()) {autoplayBlocked=true;syncMotion();} });
  }
  video.addEventListener('playing',()=>{if (!blocked() && !failed) {video.hidden=false;video.classList.add('playing');still.hidden=true;}});
  video.addEventListener('error',()=>{failed=true;syncMotion();});
  motion.addEventListener('click',()=>{
    if (userPaused()) {explicitlyPaused=false;interactionPaused=false;autoplayBlocked=false;} else explicitlyPaused=true;
    syncMotion();
  });
  form.addEventListener('focusin',()=>{focusPaused=true;syncMotion();});
  form.addEventListener('focusout',()=>{queueMicrotask(()=>{focusPaused=form.contains(document.activeElement);syncMotion();});});
  form.addEventListener('input',()=>{interactionPaused=true;status.textContent='';syncMotion();});
  form.addEventListener('invalid',()=>{interactionPaused=true;syncMotion();},true);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    interactionPaused = true;
    syncMotion();
    if (!ready || submitting || !form.reportValidity()) return;
    submitting = true;
    email.disabled = true;
    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    status.textContent = 'Joining…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(config.endpoint, {
        method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store',
        referrerPolicy: 'no-referrer', redirect: 'error', signal: controller.signal,
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: email.value, consent_version: config.consentVersion})
      });
      if (!response.ok) throw new Error('Signup unavailable');
      const result = await response.json();
      if (result.message !== 'Thanks. Your early-access request has been received.') throw new Error('Unexpected response');
      status.textContent = result.message;
      form.reset();
    } catch (_) {
      status.textContent = 'We couldn’t save that just now. Please try again.';
    } finally {
      clearTimeout(timeout);
      submitting = false;
      email.disabled = false;
      submit.disabled = false;
      form.removeAttribute('aria-busy');
      status.focus();
    }
  });

  reduced.addEventListener('change',syncMotion);
  document.addEventListener('visibilitychange',syncMotion);
  if ('IntersectionObserver' in window) new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;syncMotion();}).observe(video.parentElement);
  // Clear a temporary field value if the browser restores this page from history.
  window.addEventListener('pageshow', event => {if (event.persisted) form.reset();});
  email.disabled = !ready;
  submit.disabled = !ready;
  syncMotion();
})();
