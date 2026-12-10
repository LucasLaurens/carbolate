import type { Translations } from "./types";

export const fr: Translations = {
  nav: { today: "Aujourd'hui", settings: "Paramètres", privacy: "Vie privée" },
  noData: "Aucune donnée aujourd'hui",
  stats: {
    co2: "CO₂ estimé",
    data: "Données transférées",
    requests: "Requêtes",
    pageLoads: "Chargements de page",
    running: "Total du jour, en direct",
    thirdPartyShare: "des requêtes viennent de tiers",
    thirdPartyDetail: (third: string, total: string) => `${third} sur ${total} requêtes`,
    worldReference: (grams: string) =>
      `Moyenne d'un internaute : ≈ ${grams} de CO₂ par jour de navigation (ADEME 2023, Shift Project 2022)`,
    sobrietyScale: (position: number, count: number, thresholds: string) =>
      `Niveau ${position} sur ${count} : ${thresholds}`,
    avoided: "épargnés grâce au cache",
    avoidedHint: "Ce que ces pages auraient coûté sans le cache du navigateur",
    dayComplete: "Journée terminée",
  },
  units: { megabytes: "Mo" },
  chart: {
    title: "Top domaines par CO₂",
    sliceTooltip: (domain: string, grams: string) => `${domain} : ${grams}\u00A0g CO₂`,
    others: "Autres",
  },
  breakdown: { network: "Réseau", device: "Appareil", screen: "Écran" },
  details: {
    duration: (hours: number, minutes: number) =>
      hours > 0
        ? `${hours}\u00A0h\u00A0${String(minutes).padStart(2, "0")}`
        : `${minutes}\u00A0min`,
    screenTime: "d'écran actif",
    heaviestPage: "Page la plus lourde",
  },
  history: {
    title: "7 derniers jours",
    barTooltip: (date: string, grams: string) => `${date} : ${grams} g CO₂`,
    todayTooltip: (date: string, grams: string) => `${date} : ${grams} g CO₂, en cours`,
    backToToday: "Revenir à aujourd'hui",
    noMeasure: (date: string) => `${date} : aucune mesure`,
    versusPreviousWeek: (percent: number) =>
      `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${Math.abs(percent)} % vs. semaine précédente`,
  },
  actions: {
    export: "Export CSV",
    exporting: "Export en cours…",
    exportFailed: "L'export a échoué. Réessaie dans quelques secondes.",
  },
  badge: {
    tooltip: (grams, level) => `Carbolate — ${grams} g aujourd'hui · ${level}`,
    tooltipEmpty: "Carbolate — rien mesuré aujourd'hui",
  },
  sobrietyLevels: {
    sober: "Sobre",
    moderate: "Modéré",
    intensive: "Intensif",
    excessive: "Excessif",
  },
  equivalences: {
    emails: (n) => `≈ ${n} email${n > 1 ? "s" : ""}`,
    streamingMin: (n) => `≈ ${n}\u00A0min streaming HD`,
    streamingH: (h) => `≈ ${h}\u00A0h streaming HD`,
    car: (km) => `≈ ${km}\u00A0km en voiture`,
    flight: (km) => `≈ ${km}\u00A0km en avion`,
  },
  worldComparison: {
    wellBelow: "bien en dessous de la moyenne d'un internaute",
    below: "en dessous de la moyenne d'un internaute",
    around: "autour de la moyenne d'un internaute",
    above: "au-dessus de la moyenne d'un internaute",
    wellAbove: "bien au-dessus de la moyenne d'un internaute",
  },
  settings: {
    saved: "Enregistré",
    language: "Langue",
    method: {
      summary: "Comment ce chiffre est construit",
      measurement:
        "L'énergie n'est pas mesurable directement : les serveurs ne sont pas les nôtres, et une page web ne peut pas lire la consommation de ta machine. Carbolate multiplie ce qu'il voit (octets, durée de chargement) par des moyennes publiées.",
      perimeter:
        "Il ne compte que la navigation. La fabrication des serveurs, du réseau et de ton appareil est exclue : le chiffre réel est plus haut d'environ un quart.",
      allocation:
        "La part de l'écran est une attribution, pas une émission évitable : l'écran était déjà allumé, la page en utilise une part. Fermer l'onglet ne l'éteint pas.",
    },
    retention: {
      label: "Historique conservé",
      options: { 1: "1 jour", 7: "7 jours", [-1]: "Tout" },
      confirm: (days: number) =>
        `${days} ${days === 1 ? "journée enregistrée sera supprimée définitivement" : "journées enregistrées seront supprimées définitivement"}. C'est irréversible.`,
      confirmWithExport: (days: number) =>
        `${days} ${days === 1 ? "journée enregistrée va être exportée" : "journées enregistrées vont être exportées"} en CSV, puis ${days === 1 ? "supprimée" : "supprimées"} de l'extension.`,
    },
    autoExport: {
      label: "Exporter avant de supprimer",
      hint: "Télécharge un CSV à chaque suppression de journées.",
    },
  },
};
