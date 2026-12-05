"use client";

import { useId, useState } from "react";
import { ChevronDown, ScrollText } from "lucide-react";
import styles from "./auction-notice-rules.module.css";

type NoticeLanguage = "both" | "en" | "am";

interface BilingualText {
  en: string;
  am: string;
}

interface AuctionRuleArticle {
  id: string;
  articleLabel: BilingualText;
  title: BilingualText;
  lead?: BilingualText;
  listStyle: "alpha" | "numbered";
  items: BilingualText[];
}

const NOTICE_COPY = {
  heading: {
    en: "Auction Notice & Rules",
    am: "የጨረታ ማስታወቂያ እና ደንቦች",
  },
  subtitle: {
    en: "Ministry of Finance Electronic Property Disposal Directive (Articles 41–44)",
    am: "የገንዘብ ሚኒስቴር የኤሌክትሮኒክ ንብረት አወጋገድ መመሪያ (አንቀጽ 41–44)",
  },
  badge: {
    en: "Notice Form",
    am: "የማስታወቂያ ቅጽ",
  },
  intro: {
    en: "Official auction notice governing this listing. Bidders participating in the electronic auction must comply with the procedures, bid security rules, and settlement terms below:",
    am: "ይህንን ዝርዝር የሚገዛ ይፋዊ የጨረታ ማስታወቂያ። በኤሌክትሮኒክ ጨረታው የሚሳተፉ ተጫራቾች ከዚህ በታች የተዘረዘሩትን የጨረታ ሂደቶች፣ የጨረታ ማስከበሪያ ደንቦች እና የክፍያ መፈጸሚያ ቃሎች ማክበር አለባቸው፦",
  },
  expandAll: {
    en: "Expand all",
    am: "ሁሉንም ክፈት",
  },
  collapseAll: {
    en: "Collapse all",
    am: "ሁሉንም ዝጋ",
  },
} satisfies Record<string, BilingualText>;

const LANGUAGE_OPTIONS: { id: NoticeLanguage; label: string }[] = [
  { id: "both", label: "EN & አማ" },
  { id: "en", label: "English" },
  { id: "am", label: "አማርኛ" },
];

const AUCTION_NOTICE_ARTICLES: AuctionRuleArticle[] = [
  {
    id: "article-41",
    articleLabel: { en: "Article 41(4)", am: "አንቀጽ 41(4)" },
    title: {
      en: "Electronic Auction Notification Requirements",
      am: "የኤሌክትሮኒክ ጨረታ ማስታወቂያ ዝርዝር መስፈርቶች",
    },
    lead: {
      en: "Public Bodies must include at least the following details in their electronic auction notification:",
      am: "የመንግሥት መሥሪያ ቤቶች በኤሌክትሮኒክ የጨረታ ማስታወቂያቸው ላይ ቢያንስ የሚከተሉትን ዝርዝር መረጃዎች ማካተት አለባቸው፦",
    },
    listStyle: "alpha",
    items: [
      {
        en: "Name and address of the Public Body.",
        am: "የመንግሥት መሥሪያ ቤቱ ስም እና አድራሻ፣",
      },
      {
        en: "Type and detailed description of the items.",
        am: "የሚሸጡት ንብረቶች ዓይነት እና ዝርዝር መግለጫ፣",
      },
      {
        en: "Time period during which the items will be available for inspection and the location where the items can be viewed.",
        am: "ንብረቶቹ ለዕይታ/ለምርመራ የሚቀርቡበት የጊዜ ገደብ እና የሚገኙበት ቦታ፣",
      },
      {
        en: "Deadline for bidders to submit their bids.",
        am: "ተጫራቾች የመጫረቻ ዋጋቸውን የሚያቀርቡበት የመጨረሻ ቀንና ሰዓት፣",
      },
      {
        en: "Date and time when the auction will be opened and closed.",
        am: "ጨረታው የሚከፈትበት እና የሚዘጋበት ቀንና ሰዓት፣",
      },
      {
        en: "Explanation that the bid security will be forfeited if bidders withdraw after the auction opens.",
        am: "ጨረታው ከተከፈተ በኋላ ተጫራቾች ራሳቸውን ካገለሉ የጨረታ ማስከበሪያው ለመንግሥት ገቢ እንደሚሆን (እንደሚወረስ) የሚገልጽ ማብራሪያ፣",
      },
      {
        en: "Deadline for settlement of the payment.",
        am: "የክፍያ መፈጸሚያ የመጨረሻ ጊዜ ገደብ፣",
      },
      {
        en: "Statement on the right of the Public Body to cancel the auction fully or partially.",
        am: "የመንግሥት መሥሪያ ቤቱ ጨረታውን በከፊል ወይም በሙሉ የመሰረዝ መብት እንዳለው የሚገልጽ መግለጫ።",
      },
    ],
  },
  {
    id: "article-42",
    articleLabel: { en: "Article 42", am: "አንቀጽ 42" },
    title: {
      en: "Auction Procedures for Properties to be Disposed",
      am: "የሚወገዱ ንብረቶች የጨረታ አፈጻጸም ሥርዓት",
    },
    listStyle: "numbered",
    items: [
      {
        en: "The Property Administration Unit must open and close the auction on the electronic system based on the date and time specified in the auction document.",
        am: "የንብረት አስተዳደር ክፍሉ በጨረታ ሰነዱ ላይ በተጠቀሰው ቀንና ሰዓት መሠረት ጨረታውን በኤሌክትሮኒክ ሥርዓቱ ላይ መክፈትና መዝጋት አለበት።",
      },
      {
        en: "Any bidder who fails to submit their private auction key within the designated time shall be considered to have withdrawn from the auction by their own consent.",
        am: "ማንኛውም ተጫራች በተወሰነው ጊዜ ውስጥ የግል የጨረታ ቁልፉን (Private Key) ካላስገባ በራሱ ፈቃድ ከጨረታው እንደወጣ ይቆጠራል።",
      },
      {
        en: "If there are insufficient bidders or the submitted bid price is not acceptable, the office has the right to reissue the auction notice or cancel the auction and use an alternative disposal method.",
        am: "በቂ ተጫራቾች ካልቀረቡ ወይም የቀረበው የመጫረቻ ዋጋ ተቀባይነት ከሌለው፣ መሥሪያ ቤቱ የጨረታ ማስታወቂያውን በድጋሚ የማውጣት ወይም ጨረታውን ሰርዞ ሌላ የንብረት ማስወገጃ ዘዴ የመጠቀም መብት አለው።",
      },
      {
        en: "If the highest bidder refuses to take delivery of the item, the Public Body may, after assessing the prior benefit and confirming the timeliness and legality of the price discount, declare the second highest bidder as the winner or call for a new auction.",
        am: "ከፍተኛ ዋጋ ያቀረበው አሸናፊ ንብረቱን ለመረከብ ፈቃደኛ ካልሆነ፣ የመንግሥት መሥሪያ ቤቱ የሚገኘውን ጥቅም እና የዋጋ ልዩነቱን ሕጋዊነትና ወቅታዊነት በማረጋገጥ ሁለተኛ የወጣውን ተጫራች አሸናፊ አድርጎ መሰየም ወይም አዲስ ጨረታ መጥራት ይችላል።",
      },
      {
        en: "Any auction conducted through the government electronic property sale system must be carried out using electronic communication methods without the need for bidders to be physically present.",
        am: "በመንግሥት የኤሌክትሮኒክ ንብረት ሽያጭ ሥርዓት የሚካሄድ ማንኛውም ጨረታ ተጫራቾች በአካል መገኘት ሳያስፈልጋቸው በኤሌክትሮኒክ የመገናኛ ዘዴ መከናወን አለበት።",
      },
      {
        en: "The Property Administration Unit must hold a post-auction meeting and submit a report on the auction process and its implementation to the head of the Public Body.",
        am: "የንብረት አስተዳደር ክፍሉ ከጨረታው በኋላ ስብሰባ በማካሄድ ስለ ጨረታው ሂደት እና አፈጻጸም ለመንግሥት መሥሪያ ቤቱ የበላይ ኃላፊ ሪፖርት ማቅረብ አለበት።",
      },
    ],
  },
  {
    id: "article-43",
    articleLabel: { en: "Article 43", am: "አንቀጽ 43" },
    title: {
      en: "Bid Security",
      am: "የጨረታ ማስከበሪያ ዋስትና",
    },
    listStyle: "numbered",
    items: [
      {
        en: "The Public Body must require a bid security deposit based on the estimated value of the property to be disposed of, not less than 0.5% and not exceeding 2% of the estimated value. However, the auction security deposit shall not exceed Birr 100,000 (one hundred thousand birr).",
        am: "የመንግሥት መሥሪያ ቤቱ የሚወገደውን ንብረት ግምታዊ ዋጋ መሠረት በማድረግ ከ0.5% ያላነሰ እና ከ2% ያልበለጠ የጨረታ ማስከበሪያ ዋስትና መጠየቅ አለበት። ሆኖም የጨረታ ማስከበሪያው ከብር 100,000 (አንድ መቶ ሺህ ብር) መብለጥ የለበትም።",
      },
      {
        en: "Without prejudice to sub-article 1 of this Article, for vehicles and special machinery to be disposed of by the Public Body, a bid security deposit of up to 5% of the total estimated value may be required. However, this deposit shall not exceed Birr 200,000 (two hundred thousand birr).",
        am: "የዚህ አንቀጽ ንዑስ አንቀጽ 1 ድንጋጌ እንደተጠበቀ ሆኖ፣ በመንግሥት መሥሪያ ቤቱ ለሚወገዱ ተሽከርካሪዎች እና ልዩ ማሽነሪዎች ከጠቅላላው ግምታዊ ዋጋ እስከ 5% የሚደርስ የጨረታ ማስከበሪያ ሊጠየቅ ይችላል። ሆኖም ይህ ዋስትና ከብር 200,000 (ሁለት መቶ ሺህ ብር) መብለጥ የለበትም።",
      },
      {
        en: "The Public Body must specify the amount of the bid security deposit in the auction announcement and auction documents.",
        am: "የመንግሥት መሥሪያ ቤቱ የጨረታ ማስከበሪያውን መጠን በጨረታ ማስታወቂያው እና በጨረታ ሰነዶች ላይ በግልጽ መጥቀስ አለበት።",
      },
      {
        en: "As stipulated in this directive, any bidder participating in the government electronic sale or auction must submit the bid security deposit in cash to the Public Body.",
        am: "በዚህ መመሪያ በተደነገገው መሠረት በመንግሥት የኤሌክትሮኒክ ሽያጭ ወይም ጨረታ የሚሳተፍ ማንኛውም ተጫራች የጨረታ ማስከበሪያውን በጥሬ ገንዘብ ለመንግሥት መሥሪያ ቤቱ ማስያዝ አለበት።",
      },
      {
        en: "The unit managing the property must return the auction security deposit to bidders who did not win the auction after the complaint period has ended and the auction winner has been confirmed.",
        am: "ንብረቱን የሚያስተዳድረው ክፍል የቅሬታ ማቅረቢያ ጊዜው ካለፈ እና የጨረታው አሸናፊ ከተረጋገጠ በኋላ ጨረታውን ላላሸነፉ ተጫራቾች ያስያዙትን የጨረታ ማስከበሪያ መመለስ አለበት።",
      },
      {
        en: "If the winning bidder fails to take delivery of the property within the specified time limit, the bid security deposit submitted shall be forfeited.",
        am: "አሸናፊው ተጫራች በተወሰነው የጊዜ ገደብ ውስጥ ንብረቱን ካልተረከበ ያስያዘው የጨረታ ማስከበሪያ ዋስትና ለመንግሥት ገቢ ይሆናል (ይወረሳል)።",
      },
    ],
  },
  {
    id: "article-44",
    articleLabel: { en: "Article 44", am: "አንቀጽ 44" },
    title: {
      en: "Electronic Auction",
      am: "የኤሌክትሮኒክ ጨረታ",
    },
    lead: {
      en: "Public Bodies must include the following points when conducting an electronic public auction:",
      am: "የመንግሥት መሥሪያ ቤቶች የኤሌክትሮኒክ ሕዝባዊ ጨረታ ሲያካሂዱ የሚከተሉትን ነጥቦች ማካተት አለባቸው፦",
    },
    listStyle: "alpha",
    items: [
      {
        en: "The name and address of the Public Body.",
        am: "የመንግሥት መሥሪያ ቤቱ ስም እና አድራሻ።",
      },
    ],
  },
];

function BilingualLine({
  copy,
  language,
  secondaryClassName,
}: {
  copy: BilingualText;
  language: NoticeLanguage;
  secondaryClassName?: string;
}) {
  if (language === "en") return <>{copy.en}</>;
  if (language === "am") return <span lang="am">{copy.am}</span>;
  return (
    <span className={styles.rulePair}>
      <span>{copy.en}</span>
      <span lang="am" className={secondaryClassName ?? styles.ruleAmharicSecondary}>
        {copy.am}
      </span>
    </span>
  );
}

interface AuctionNoticeRulesProps {
  headingLevel?: "h3" | "h4";
}

/**
 * Displays official electronic auction directive notice rules in English and Amharic
 * under a listing description.
 */
export function AuctionNoticeRules({
  headingLevel = "h3",
}: AuctionNoticeRulesProps) {
  const headingId = useId();
  const [language, setLanguage] = useState<NoticeLanguage>("both");
  const [openMap, setOpenMap] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(AUCTION_NOTICE_ARTICLES.map((article) => [article.id, true])),
  );

  const allOpen = AUCTION_NOTICE_ARTICLES.every((article) => openMap[article.id]);
  const HeadingTag = headingLevel;

  function handleToggleAll() {
    const nextState = !allOpen;
    setOpenMap(
      Object.fromEntries(
        AUCTION_NOTICE_ARTICLES.map((article) => [article.id, nextState]),
      ),
    );
  }

  return (
    <section className={styles.noticeBox} aria-labelledby={headingId}>
      <div className={styles.noticeHeader}>
        <div className={styles.noticeTitleGroup}>
          <span className={styles.noticeIcon} aria-hidden="true">
            <ScrollText size={16} />
          </span>
          <div>
            <HeadingTag id={headingId} className={styles.noticeHeading}>
              {language === "am" ? (
                <span lang="am">{NOTICE_COPY.heading.am}</span>
              ) : language === "en" ? (
                NOTICE_COPY.heading.en
              ) : (
                <>
                  {NOTICE_COPY.heading.en} ·{" "}
                  <span lang="am">{NOTICE_COPY.heading.am}</span>
                </>
              )}
            </HeadingTag>
            <p className={styles.noticeSubtitle}>
              <BilingualLine copy={NOTICE_COPY.subtitle} language={language} />
            </p>
          </div>
        </div>

        <div className={styles.noticeControls}>
          <span className={styles.noticeBadge}>
            {language === "am" ? (
              <span lang="am">{NOTICE_COPY.badge.am}</span>
            ) : (
              NOTICE_COPY.badge.en
            )}
          </span>
          <div
            className={styles.langSwitcher}
            role="group"
            aria-label="Notice language"
          >
            {LANGUAGE_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={language === option.id}
                onClick={() => setLanguage(option.id)}
                className={`${styles.langButton} ${
                  language === option.id ? styles.langButtonActive : ""
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleToggleAll}
            aria-expanded={allOpen}
            className={styles.toggleAllButton}
          >
            {allOpen ? (
              language === "am" ? (
                <span lang="am">{NOTICE_COPY.collapseAll.am}</span>
              ) : (
                NOTICE_COPY.collapseAll.en
              )
            ) : language === "am" ? (
              <span lang="am">{NOTICE_COPY.expandAll.am}</span>
            ) : (
              NOTICE_COPY.expandAll.en
            )}
          </button>
        </div>
      </div>

      <p className={styles.noticeIntro}>
        <BilingualLine
          copy={NOTICE_COPY.intro}
          language={language}
          secondaryClassName={styles.ruleAmharicSecondary}
        />
      </p>

      <div className={styles.articlesList}>
        {AUCTION_NOTICE_ARTICLES.map((article) => (
          <details
            key={article.id}
            open={Boolean(openMap[article.id])}
            onToggle={(event) => {
              const isOpen = event.currentTarget.open;
              setOpenMap((current) =>
                current[article.id] === isOpen
                  ? current
                  : { ...current, [article.id]: isOpen },
              );
            }}
            className={styles.articleDetails}
          >
            <summary className={styles.articleSummary}>
              <ChevronDown
                size={15}
                aria-hidden="true"
                className={styles.chevron}
              />
              <span className={styles.articleTag}>
                {language === "am" ? (
                  <span lang="am">{article.articleLabel.am}</span>
                ) : language === "en" ? (
                  article.articleLabel.en
                ) : (
                  <>
                    {article.articleLabel.en} /{" "}
                    <span lang="am">{article.articleLabel.am}</span>
                  </>
                )}
              </span>
              <span>
                {language === "am" ? (
                  <span lang="am">{article.title.am}</span>
                ) : language === "en" ? (
                  article.title.en
                ) : (
                  <>
                    {article.title.en}{" "}
                    <span lang="am" className={styles.summaryAmharic}>
                      ({article.title.am})
                    </span>
                  </>
                )}
              </span>
            </summary>

            <div className={styles.articleBody}>
              {article.lead && (
                <p className={styles.articleLead}>
                  <BilingualLine copy={article.lead} language={language} />
                </p>
              )}
              <ol
                className={`${styles.ruleList} ${
                  article.listStyle === "alpha"
                    ? styles.ruleListAlpha
                    : styles.ruleListNumbered
                }`}
              >
                {article.items.map((item) => (
                  <li key={item.en}>
                    <BilingualLine copy={item} language={language} />
                  </li>
                ))}
              </ol>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
