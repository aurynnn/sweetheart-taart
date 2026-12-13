// src/data/home.ts — Content for the home page sections.

export const OCCASIONS = [
  { label: 'Verjaardag', icon: 'fa-cake-candles' },
  { label: 'Communie', icon: 'fa-dove' },
  { label: 'Huwelijk', icon: 'fa-ring' },
  { label: 'Doopsel', icon: 'fa-baby' },
  { label: 'Baby shower', icon: 'fa-baby-carriage' },
  { label: 'Jubileum', icon: 'fa-champagne-glasses' },
  { label: 'Lentefeest', icon: 'fa-seedling' },
  { label: 'Gewoon omdat het kan', icon: 'fa-heart' },
];

export const STEPS = [
  {
    title: 'Prik een datum',
    text: 'Kies eerst wanneer je je bestelling ophaalt: de kalender toont live welke dagen en ophaalmomenten nog vrij zijn.',
    icon: 'fa-calendar-check',
    image: '/images/cards/cupcakes-640.webp',
  },
  {
    title: 'Kies je lekkers',
    text: 'Feesttaart, koekjes of mini-gebak — combineer gerust. Kies gelegenheid, aantal personen en smaak.',
    icon: 'fa-cake-candles',
    image: '/images/cards/trouwtaart-640.webp',
  },
  {
    title: 'Maak het persoonlijk',
    text: 'Een thema, een naam, een figuurtje of een voorbeeldfoto? Vertel het me, alles kan op maat.',
    icon: 'fa-wand-magic-sparkles',
    image: '/images/cards/koekjes-640.webp',
  },
  {
    title: 'Ik bevestig',
    text: 'Je krijgt van mij een mail met de bevestiging en definitieve prijs. Voor een taart betaal je een voorschot, daarna is het aftellen tot het feest!',
    icon: 'fa-heart',
    image: '/images/nathalie-portret-240.jpg',
  },
];

export const INTRO_STATS = [
  { label: 'Bakatelier sinds', value: 2018, from: 2000, suffix: '' },
  { label: 'Handgemaakt', value: 100, from: 0, suffix: '%' },
];

// Photos of customers that go with the testimonials (by author name)
export const TESTIMONIAL_PHOTOS: Record<string, string> = {
  'Sofie Missiaen': '/images/mini-collectie/sofie.jpg',
  'Vanessa Anaïs Verkempynck': '/images/mini-collectie/vanessa.jpg',
};
