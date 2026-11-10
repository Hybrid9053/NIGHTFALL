import type { Dictionary } from "./en";

/**
 * Kiswahili UI strings.
 * NOTE: first-draft translations — must be reviewed by a native speaker before release
 * (tracked in docs/ISSUES.md).
 */
export const sw: Dictionary = {
  app: {
    name: "NIGHTFALL",
    tagline: "Akili moja. Maeneo mengi ya kazi.",
    milestone: "Toleo la msingi · M0",
  },
  nav: {
    dashboard: "Dashibodi",
    workspaces: "Maeneo ya kazi",
    assistant: "Msaidizi",
    library: "Maktaba",
    settings: "Mipangilio",
    designSystem: "Mfumo wa muundo",
    openMenu: "Fungua menyu",
    closeMenu: "Funga menyu",
    primary: "Kuu",
  },
  switcher: {
    label: "Eneo la kazi",
    none: "Bado hakuna eneo la kazi",
    hint: "Maeneo ya kazi yanakuja katika M2",
  },
  status: {
    available: "Inapatikana",
    planned: "Imepangwa",
    comingIn: "Inakuja katika {milestone}",
    notSignedIn: "Hujaingia",
  },
  dashboard: {
    greeting: "Karibu tena.",
    intro:
      "Huu ni msingi wa NIGHTFALL. Kiolesura, mfumo wa muundo na urambazaji viko tayari; akaunti, maeneo ya kazi na AI vitajengwa hatua kwa hatua.",
    workspacesTitle: "Maeneo yako ya kazi",
    workspacesEmpty: "Bado huna eneo la kazi.",
    workspacesEmptyHint:
      "Kila eneo la kazi lina nyaraka, kazi, mazungumzo na maelekezo yake ya AI — yametengwa kwa chaguo-msingi.",
    templatesTitle: "Violezo vya maeneo ya kazi",
    roadmapTitle: "Maendeleo ya ujenzi",
    contextTitle: "Faragha kwa chaguo-msingi",
    contextBody:
      "Msaidizi ataona eneo la kazi lililo wazi pekee, isipokuwa uunganishe mengine kwa ruhusa yako katika mazungumzo.",
  },
  workspaces: {
    title: "Maeneo ya kazi",
    intro: "Unda eneo tofauti kwa kila sehemu ya maisha yako. Hakuna kinachoshirikiwa kati yao bila ruhusa yako.",
    create: "Unda eneo la kazi",
    templates: "Violezo",
  },
  assistant: {
    title: "Msaidizi",
    body: "Mazungumzo ya AI yanayojua eneo lako la kazi, yenye majibu yanayonukuu nyaraka zako. Kikomo cha matumizi ya kila mwezi kinazingatiwa kabla ya kila ombi.",
  },
  library: {
    title: "Maktaba",
    body: "Pakia maelezo ya mihadhara, makala na mitihani iliyopita mara moja. Yatafute na uulize maswali yenye marejeo ya kurasa.",
  },
  settings: {
    title: "Mipangilio",
    body: "Wasifu, lugha, vipindi, modeli ya AI na bajeti ya kila mwezi.",
    language: "Lugha",
    aiModel: "Modeli ya AI ya msingi",
    budget: "Bajeti ya AI ya kila mwezi",
  },
  roadmap: {
    m0: "Msingi na mfumo wa muundo",
    m1: "Akaunti na kuingia",
    m2: "Maeneo ya kazi na utengaji",
    m3: "Msaidizi wa AI na vikomo vya matumizi",
    m4: "Chuo: kozi na tarehe za mwisho",
    m5: "Nyaraka na utafutaji",
    m6: "Ufundishaji wenye marejeo",
    m7: "Maelezo, kadi za kujifunzia na majaribio",
    m8: "Mpangaji wa masomo",
  },
  notFound: {
    title: "Ukurasa haupatikani",
    body: "Ukurasa huu haupo, au huna ruhusa ya kuuona.",
    back: "Rudi kwenye dashibodi",
  },
};
