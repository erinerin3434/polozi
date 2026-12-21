/**
 * Legal texts. These describe the platform's actual data processing. They must be reviewed
 * by a lawyer and completed with the operating company's registered details before launch.
 */
type Section = { h: string; p: string[] };
type Doc = { updated: string; intro: string; sections: Section[] };

const company = {
  name: process.env.NEXT_PUBLIC_COMPANY_NAME || "Polozi.mk",
  address: process.env.NEXT_PUBLIC_COMPANY_ADDRESS || "",
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
};
const contactLine = (l: "mk" | "sq" | "en") =>
  company.email
    ? { mk: `е-пошта ${company.email}`, sq: `email ${company.email}`, en: `email ${company.email}` }[l]
    : { mk: "формуларот на страницата „Контакт“", sq: "formularin në faqen „Kontakti“", en: "the form on our Contact page" }[l];
const ctrl = () => `${company.name}${company.address ? `, ${company.address}` : ""}`;

export const privacy: Record<"mk" | "sq" | "en", Doc> = {
  en: {
    updated: "21 December 2026",
    intro: `This policy explains how ${company.name} ("we") processes personal data when you use Polozi.mk, in line with the Law on Personal Data Protection of North Macedonia.`,
    sections: [
      { h: "Controller", p: [`The controller of your personal data is ${ctrl()}. You can reach us via ${contactLine("en")}.`] },
      { h: "Data we process", p: [
        "Account data: your name, email address, preferred language and password (stored only as a secure hash by our authentication provider).",
        "Learning data: your answers, practice sessions, mock exam results, mistakes and progress statistics.",
        "Payment data: amount, status, date, payment method and the reference issued by the payment provider. We never receive or store payment card numbers.",
        "Messages you send us through the contact form or question reports.",
        "Technical data needed to keep the service secure, such as authentication cookies and server logs.",
      ] },
      { h: "Purposes and legal bases", p: [
        "To provide your account and learning features (performance of a contract).",
        "To process payments and keep accounting records (contract and legal obligation).",
        "To keep the service secure and prevent abuse, including rate limiting (legitimate interest).",
        "To answer your messages (legitimate interest or your request).",
      ] },
      { h: "Processors and transfers", p: [
        "We use Supabase for database, authentication and file storage and Vercel for hosting. Payments are handled by licensed payment providers or your bank. These processors act on our instructions. Where data is processed outside North Macedonia, we rely on appropriate safeguards required by law.",
      ] },
      { h: "Retention", p: [
        "Account and learning data are kept while your account exists. Payment records are kept for the period required by accounting law. Contact messages are deleted when no longer needed.",
      ] },
      { h: "Your rights", p: [
        "You have the right to access, rectify and erase your data, to restrict or object to processing, and to data portability. To exercise these rights contact us. You may also lodge a complaint with the Personal Data Protection Agency.",
      ] },
      { h: "Cookies", p: [
        "We use only essential cookies required to keep you signed in and to remember your language. We do not use advertising cookies.",
      ] },
      { h: "Security", p: [
        "Data is encrypted in transit, access is restricted by role, and every student can access only their own data. Administrative actions on content and payments are logged.",
      ] },
    ],
  },
  mk: {
    updated: "21 декември 2026",
    intro: `Оваа политика објаснува како ${company.name} („ние“) ги обработува личните податоци кога го користите Polozi.mk, во согласност со Законот за заштита на личните податоци.`,
    sections: [
      { h: "Контролор", p: [`Контролор на вашите лични податоци е ${ctrl()}. Можете да нè контактирате преку ${contactLine("mk")}.`] },
      { h: "Податоци што ги обработуваме", p: [
        "Податоци за профилот: име, адреса за е-пошта, претпочитан јазик и лозинка (се чува само како безбеден хеш кај давателот на автентикација).",
        "Податоци за учењето: вашите одговори, сесии за вежбање, резултати од пробни испити, грешки и статистика за напредокот.",
        "Податоци за плаќање: износ, статус, датум, начин на плаќање и референца од давателот на платни услуги. Никогаш не примаме ниту чуваме броеви на платежни картички.",
        "Пораки што ни ги испраќате преку формуларот за контакт или пријавите за прашања.",
        "Технички податоци потребни за безбедност на услугата, како колачиња за автентикација и серверски записи.",
      ] },
      { h: "Цели и правен основ", p: [
        "За обезбедување на профилот и можностите за учење (извршување договор).",
        "За обработка на плаќања и сметководствена евиденција (договор и законска обврска).",
        "За безбедност на услугата и спречување злоупотреба, вклучително ограничување на бројот на барања (легитимен интерес).",
        "За одговор на вашите пораки (легитимен интерес или ваше барање).",
      ] },
      { h: "Обработувачи и пренос", p: [
        "Користиме Supabase за база на податоци, автентикација и складирање датотеки и Vercel за хостирање. Плаќањата ги обработуваат лиценцирани даватели на платни услуги или вашата банка. Обработувачите постапуваат според нашите упатства. Кога податоците се обработуваат надвор од Македонија, применуваме соодветни заштитни мерки пропишани со закон.",
      ] },
      { h: "Чување", p: [
        "Податоците за профилот и учењето се чуваат додека постои профилот. Податоците за плаќања се чуваат онолку колку што бара законот за сметководство. Пораките за контакт се бришат кога повеќе не се потребни.",
      ] },
      { h: "Ваши права", p: [
        "Имате право на пристап, исправка и бришење на податоците, ограничување или приговор на обработката и преносливост на податоците. За да ги остварите правата, контактирајте нè. Имате право и на претставка до Агенцијата за заштита на личните податоци.",
      ] },
      { h: "Колачиња", p: [
        "Користиме само неопходни колачиња за да останете најавени и да се запомни јазикот. Не користиме рекламни колачиња.",
      ] },
      { h: "Безбедност", p: [
        "Податоците се шифрирани при пренос, пристапот е ограничен според улога, а секој корисник има пристап само до своите податоци. Административните активности врз содржината и плаќањата се евидентираат.",
      ] },
    ],
  },
  sq: {
    updated: "21 dhjetor 2026",
    intro: `Kjo politikë shpjegon si ${company.name} („ne“) përpunon të dhënat personale kur përdorni Polozi.mk, në përputhje me Ligjin për mbrojtjen e të dhënave personale.`,
    sections: [
      { h: "Kontrolluesi", p: [`Kontrolluesi i të dhënave tuaja personale është ${ctrl()}. Mund të na kontaktoni nëpërmjet ${contactLine("sq")}.`] },
      { h: "Të dhënat që përpunojmë", p: [
        "Të dhënat e llogarisë: emri, adresa e emailit, gjuha e preferuar dhe fjalëkalimi (ruhet vetëm si hash i sigurt te ofruesi i autentikimit).",
        "Të dhënat e mësimit: përgjigjet, seancat e ushtrimeve, rezultatet e provimeve të provës, gabimet dhe statistikat e përparimit.",
        "Të dhënat e pagesës: shuma, statusi, data, mënyra e pagesës dhe referenca nga ofruesi i pagesave. Kurrë nuk marrim dhe nuk ruajmë numra kartash pagese.",
        "Mesazhet që na dërgoni nëpërmjet formularit të kontaktit ose raporteve për pyetjet.",
        "Të dhëna teknike të nevojshme për sigurinë e shërbimit, si cookies të autentikimit dhe regjistrat e serverit.",
      ] },
      { h: "Qëllimet dhe baza ligjore", p: [
        "Për ofrimin e llogarisë dhe mundësive të mësimit (zbatimi i kontratës).",
        "Për përpunimin e pagesave dhe evidencën kontabël (kontratë dhe detyrim ligjor).",
        "Për sigurinë e shërbimit dhe parandalimin e keqpërdorimit, përfshirë kufizimin e kërkesave (interes legjitim).",
        "Për t'iu përgjigjur mesazheve tuaja (interes legjitim ose kërkesa juaj).",
      ] },
      { h: "Përpunuesit dhe transferimi", p: [
        "Përdorim Supabase për bazën e të dhënave, autentikimin dhe ruajtjen e skedarëve dhe Vercel për hostim. Pagesat i përpunojnë ofrues të licencuar të pagesave ose banka juaj. Përpunuesit veprojnë sipas udhëzimeve tona. Kur të dhënat përpunohen jashtë Maqedonisë së Veriut, zbatojmë masat mbrojtëse të kërkuara me ligj.",
      ] },
      { h: "Ruajtja", p: [
        "Të dhënat e llogarisë dhe të mësimit ruhen sa kohë ekziston llogaria. Të dhënat e pagesave ruhen për periudhën që kërkon ligji i kontabilitetit. Mesazhet e kontaktit fshihen kur nuk nevojiten më.",
      ] },
      { h: "Të drejtat tuaja", p: [
        "Keni të drejtë qasjeje, korrigjimi dhe fshirjeje të të dhënave, kufizimi ose kundërshtimi të përpunimit dhe bartshmërie të të dhënave. Për t'i ushtruar këto të drejta na kontaktoni. Keni gjithashtu të drejtë ankese te Agjencia për Mbrojtjen e të Dhënave Personale.",
      ] },
      { h: "Cookies", p: [
        "Përdorim vetëm cookies të domosdoshme për t'ju mbajtur të kyçur dhe për të mbajtur mend gjuhën. Nuk përdorim cookies reklamuese.",
      ] },
      { h: "Siguria", p: [
        "Të dhënat enkriptohen gjatë transmetimit, qasja kufizohet sipas rolit dhe çdo përdorues ka qasje vetëm në të dhënat e veta. Veprimet administrative mbi përmbajtjen dhe pagesat regjistrohen.",
      ] },
    ],
  },
};

export const terms: Record<"mk" | "sq" | "en", Doc> = {
  en: {
    updated: "21 December 2026",
    intro: `These terms govern your use of Polozi.mk, operated by ${company.name}. By creating an account you agree to them.`,
    sections: [
      { h: "The service", p: ["Polozi.mk is an independent learning platform for preparing for the driving theory examination. It is not an official examination and is not affiliated with any state authority. Passing practice tests or mock exams does not guarantee passing the official examination."] },
      { h: "Learning content", p: ["Unless clearly labelled as officially published, questions are original educational material. We review content carefully, but traffic regulations can change; the applicable law and official materials always prevail. Please report any error using the report button."] },
      { h: "Your account", p: ["You must provide accurate information and keep your password confidential. Accounts are personal and may not be shared or resold. We may suspend accounts used to abuse the service, for example by automated copying of content."] },
      { h: "Free and Premium plans", p: [
        "The free plan includes a daily practice allowance and selected content. Premium is a one-time purchase that gives full access for the stated period (30 days unless stated otherwise) and does not renew automatically.",
        "Premium starts when payment is confirmed. If you already have active Premium, a new purchase extends your access from the current end date.",
      ] },
      { h: "Payments and withdrawal", p: ["Prices are shown in Macedonian denars (MKD). Payments are processed by licensed payment providers or by bank transfer; we never store card details. Because Premium gives immediate access to digital content, by starting to use it you acknowledge that the statutory withdrawal period may no longer apply once access has begun, to the extent permitted by consumer protection law. If you were charged in error, contact us and we will resolve it."] },
      { h: "Intellectual property", p: ["The platform, its design, illustrations and original questions are protected. You may use them for your personal learning only."] },
      { h: "Liability", p: ["The service is provided for educational purposes. To the extent permitted by law, we are not liable for indirect damages or for the outcome of any official examination."] },
      { h: "Changes and governing law", p: ["We may update these terms; material changes will be announced in the app. These terms are governed by the laws of North Macedonia."] },
    ],
  },
  mk: {
    updated: "21 декември 2026",
    intro: `Овие услови го уредуваат користењето на Polozi.mk, со кој управува ${company.name}. Со креирање профил се согласувате со нив.`,
    sections: [
      { h: "Услугата", p: ["Polozi.mk е независна платформа за учење за подготовка за теоретскиот возачки испит. Не е официјален испит и не е поврзана со ниту една државна институција. Успехот на тестовите за вежбање или пробните испити не гарантира положување на официјалниот испит."] },
      { h: "Содржина за учење", p: ["Освен ако не се јасно означени како официјално објавени, прашањата се оригинален едукативен материјал. Содржината внимателно ја прегледуваме, но сообраќајните прописи може да се променат; секогаш важат законот и официјалните материјали. Ве молиме пријавете секоја грешка преку копчето за пријава."] },
      { h: "Вашиот профил", p: ["Треба да внесете точни податоци и да ја чувате лозинката во тајност. Профилите се лични и не смеат да се споделуваат ниту препродаваат. Можеме да суспендираме профил што се користи за злоупотреба, на пример за автоматско копирање на содржината."] },
      { h: "Бесплатен и Premium пакет", p: [
        "Бесплатниот пакет вклучува дневен број одговори и избрана содржина. Premium е еднократна купувачка што дава целосен пристап за наведениот период (30 дена, освен ако не е поинаку наведено) и не се обновува автоматски.",
        "Premium започнува кога плаќањето ќе биде потврдено. Ако веќе имате активен Premium, новата купувачка го продолжува пристапот од тековниот краен датум.",
      ] },
      { h: "Плаќања и откажување", p: ["Цените се во македонски денари (МКД). Плаќањата ги обработуваат лиценцирани даватели на платни услуги или се вршат со банкарски трансфер; никогаш не чуваме податоци за картички. Бидејќи Premium дава веднаш пристап до дигитална содржина, со почнување на користењето потврдувате дека законскиот рок за откажување можеби повеќе не важи откако пристапот започнал, во мера дозволена со законот за заштита на потрошувачите. Ако ви е наплатено по грешка, контактирајте нè и ќе го решиме."] },
      { h: "Интелектуална сопственост", p: ["Платформата, нејзиниот дизајн, илустрациите и оригиналните прашања се заштитени. Можете да ги користите само за лично учење."] },
      { h: "Одговорност", p: ["Услугата е наменета за едукација. Во мера дозволена со закон, не сме одговорни за индиректна штета ниту за исходот на кој било официјален испит."] },
      { h: "Измени и меродавно право", p: ["Можеме да ги ажурираме овие услови; значајните измени ќе бидат објавени во апликацијата. За овие услови важат законите на Македонија."] },
    ],
  },
  sq: {
    updated: "21 dhjetor 2026",
    intro: `Këto kushte rregullojnë përdorimin e Polozi.mk, që menaxhohet nga ${company.name}. Duke krijuar llogari, pajtoheni me to.`,
    sections: [
      { h: "Shërbimi", p: ["Polozi.mk është platformë e pavarur mësimi për përgatitjen e provimit teorik të shoferit. Nuk është provim zyrtar dhe nuk është e lidhur me asnjë institucion shtetëror. Suksesi në testet e ushtrimeve ose provimet e provës nuk garanton kalimin e provimit zyrtar."] },
      { h: "Përmbajtja e mësimit", p: ["Përveç nëse shënohen qartë si të publikuara zyrtarisht, pyetjet janë material origjinal edukativ. E shqyrtojmë përmbajtjen me kujdes, por rregulloret e trafikut mund të ndryshojnë; gjithmonë vlen ligji dhe materialet zyrtare. Ju lutemi raportoni çdo gabim me butonin e raportimit."] },
      { h: "Llogaria juaj", p: ["Duhet të jepni të dhëna të sakta dhe ta mbani fjalëkalimin të fshehtë. Llogaritë janë personale dhe nuk lejohet të ndahen ose rishiten. Mund ta pezullojmë llogarinë që përdoret për keqpërdorim, p.sh. për kopjim automatik të përmbajtjes."] },
      { h: "Paketa falas dhe Premium", p: [
        "Paketa falas përfshin një numër ditor përgjigjesh dhe përmbajtje të zgjedhur. Premium është blerje njëherëshe që jep qasje të plotë për periudhën e shënuar (30 ditë, përveç nëse shënohet ndryshe) dhe nuk rinovohet automatikisht.",
        "Premium fillon kur konfirmohet pagesa. Nëse keni tashmë Premium aktiv, blerja e re e zgjat qasjen nga data aktuale e mbarimit.",
      ] },
      { h: "Pagesat dhe tërheqja", p: ["Çmimet janë në denarë maqedonas (MKD). Pagesat i përpunojnë ofrues të licencuar të pagesave ose bëhen me transfertë bankare; kurrë nuk ruajmë të dhëna kartash. Meqë Premium jep qasje të menjëhershme në përmbajtje digjitale, duke filluar ta përdorni pranoni se afati ligjor i tërheqjes mund të mos vlejë më pasi të ketë filluar qasja, në masën e lejuar nga ligji për mbrojtjen e konsumatorit. Nëse ju është tarifuar gabimisht, na kontaktoni dhe do ta zgjidhim."] },
      { h: "Pronësia intelektuale", p: ["Platforma, dizajni, ilustrimet dhe pyetjet origjinale janë të mbrojtura. Mund t'i përdorni vetëm për mësim personal."] },
      { h: "Përgjegjësia", p: ["Shërbimi ofrohet për qëllime edukative. Në masën e lejuar nga ligji, nuk jemi përgjegjës për dëme indirekte as për rezultatin e ndonjë provimi zyrtar."] },
      { h: "Ndryshimet dhe ligji i zbatueshëm", p: ["Mund t'i përditësojmë këto kushte; ndryshimet e rëndësishme do të njoftohen në aplikacion. Këto kushte rregullohen nga ligjet e Maqedonisë së Veriut."] },
    ],
  },
};
