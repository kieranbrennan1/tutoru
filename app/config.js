// TutorU settings. Public values only (Supabase's publishable key is meant to be in the page).
// Supabase project "TutorU" (made 2026-12-15). Codes go out by real email when emailReady is true (on since 2026-12-15,
// sent from admin.tutoru@gmail.com through Gmail SMTP). Set it false to go back to test mode, which shows
// the code on screen and saves only on the phone.
// On this Mac only, opening a page with ?demo shows the sample tutors and never touches the real accounts or database.
const TUTORU_DEMO = (() => {
  if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return false;
  if (location.search.includes('demo')) sessionStorage.setItem('tutoruDemo', '1');
  return sessionStorage.getItem('tutoruDemo') === '1';
})();
window.TUTORU_CONFIG = {
  supabaseUrl: 'https://kezcbnaghqaiacnqbgqh.supabase.co',
  supabaseKey: 'sb_publishable_GaxhoOh4uuc63wUXQW99Iw_f1jVt6bl',
  emailReady: !TUTORU_DEMO,
  codeLength: 6,
};
