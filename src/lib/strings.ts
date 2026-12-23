// All UI text lives here so we can add Amharic later.
export const strings = {
  appName: "Qetero",
  tagline: "Online booking for small businesses",
  landing: {
    heroTitle: "Stop missing bookings.",
    heroBody:
      "Give your customers a simple link to book a time with you. No more missed calls, no more double bookings.",
    ctaPrimary: "Create your booking page",
    ctaSecondary: "Log in",
    howTitle: "How it works",
    steps: [
      {
        title: "Add your services",
        body: "Haircut, 30 minutes, 200 ETB. Set your prices and how long each one takes.",
      },
      {
        title: "Set your hours",
        body: "Choose the days and times you work. Only free slots are shown to customers.",
      },
      {
        title: "Share your link",
        body: "Post it on Telegram, Instagram or your shop door. Customers book in seconds.",
      },
    ],
    forTitle: "Made for",
    forList: ["Barbershops", "Salons", "Tutors", "Clinics", "Spas", "Consultants"],
    footer: "Built for small businesses in Ethiopia.",
  },
} as const;
