/*
 * Site settings — the only file you should need to edit.
 *
 * While whatsapp AND web3formsKey are both empty, the booking form runs in
 * preview mode: it validates and builds the message, then shows it on the
 * page instead of sending it anywhere.
 */
window.SITE_CONFIG = {
  // Business name used in WhatsApp/e-mail messages.
  businessName: 'Claw Party Co.',

  // WhatsApp number that receives bookings: country + area code + number,
  // digits only. Example: '5511912345678'. Leave empty for preview mode.
  whatsapp: '',

  // Access key from https://web3forms.com (free). Enter the e-mail address
  // that should receive bookings there and they e-mail you the key.
  // Leave empty to skip e-mail.
  web3formsKey: '',

  // Where the booked dates come from. Either:
  //  - a JSON file in this repo (default), relative to the site root, or
  //  - a Google Sheet published as CSV (File > Share > Publish to web > CSV),
  //    with one date per row in the first column (2027-01-09 or 09/01/2027).
  bookedDatesUrl: 'data/booked-dates.json',

  // Minimum notice for a booking, in days, and how far ahead people can book.
  minLeadDays: 2,
  maxMonthsAhead: 12
};
