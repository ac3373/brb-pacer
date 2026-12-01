/*
 * BRB Pacer — default data for the 2026–27 academic year.
 * Everything here is editable in the app's Settings.
 * Update these each year from Cornell Dining and the Registrar:
 *   https://scl.cornell.edu/residential-life/dining/meal-plans-rates
 *   https://registrar.cornell.edu/calendar
 */
window.BRB = window.BRB || {};

BRB.DEFAULTS = {
  // Big Red Bucks added per semester, by plan (Cornell Dining, 2025–26 published amounts)
  plans: {
    unlimited:   { label: 'Unlimited',            brbs: 400 },
    house:       { label: 'House (West Campus)',  brbs: 400 },
    collegetown: { label: 'Collegetown',          brbs: 500 },
    custom:      { label: 'Other / custom',       brbs: 0 }
  },

  // Spring 2027 meal service starts with lunch on Jan 12, 2027; spring BRBs are added automatically.
  springDepositDate: '2027-01-12',

  // Spring 2027 meal service ends with dinner on Fri, May 21, 2027. BRBs don't carry into next year.
  endDate: '2027-05-21',

  // Days you're off campus don't count toward your budget.
  away: [
    { label: 'Winter break', start: '2026-12-20', end: '2027-01-24' },
    { label: 'Spring break', start: '2027-03-27', end: '2027-04-04' }
  ],

  // One-tap buttons. Example prices — edit them to match what you actually buy.
  presets: [
    { label: 'Coffee',          amount: 3.25 },
    { label: 'Snack',           amount: 2.75 },
    { label: 'Smoothie',        amount: 7.50 },
    { label: 'Bowl / sandwich', amount: 12.00 }
  ],

  // Dining room prices when paying with BRBs (Cornell Dining, 2025–26)
  prices: { breakfast: 10.35, lunch: 14.60, dinner: 18.10 }
};
