/* Clinic facts in one place. The booking calendar and the chat assistant both
   read from here, so a change of hours or number only happens once. */
export const CLINIC = {
  name: 'The Dental Hub by Dr Abdul Subhan',
  dentist: 'Dr Abdul Subhan',
  address: 'Jan Medicose, Kashmir Road, Mansehra 21300',
  mapsHref: 'https://share.google/tJVbxlNZqHaSsEj5I',
  email: 'subhanabdul1196@gmail.com',
  facebook: 'https://www.facebook.com/p/Dr-Abdul-Subhan-61583826400131/',
  tiktok: '@drabdulsubhan', tiktokHref: 'https://www.tiktok.com/@drabdulsubhan',
  rating: '4.8', reviews: 70,
  hoursText: 'Monday to Saturday, 9am to 7pm. Closed on Sunday.',
  phone: '0348 9737489', phoneHref: 'tel:+923489737489',
  bookingHref: 'https://links.growthgenie.pro/widget/booking/fd0TZUWicyEtpzkS3IhZ',
  whatsapp: '0348 9737489', whatsappHref: 'https://wa.me/923489737489',
  treatments: ['Scaling and polishing', 'Root canal treatment (RCT)', 'Laser fillings', 'Crowns and bridges', 'Implants', 'Orthodontic treatment (braces)', 'Extractions', 'Dentures (complete sets)'],

  // Booking calendar: clinic hours confirmed 17 Dec 2026 (Mon to Sat 09:00 to 19:00, Sunday closed)
  timeZone: 'Asia/Karachi',
  open: '09:00',          // first slot
  close: '19:00',         // last slot ends here
  step: 30,               // minutes per slot
  closedDays: [0],        // 0 = Sunday … 6 = Saturday
  daysAhead: 30,          // how far ahead people can book
  leadMinutes: 120,       // no slots sooner than this from now
  weekStart: 1,           // calendar starts on Monday
};
