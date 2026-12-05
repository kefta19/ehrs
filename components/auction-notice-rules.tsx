"use client";

import { useId, useState } from "react";
import { ChevronDown, ScrollText } from "lucide-react";
import styles from "./auction-notice-rules.module.css";

interface AuctionRuleArticle {
  id: string;
  articleLabel: string;
  title: string;
  lead?: string;
  listStyle: "alpha" | "numbered";
  items: string[];
}

const AUCTION_NOTICE_ARTICLES: AuctionRuleArticle[] = [
  {
    id: "article-41",
    articleLabel: "Article 41(4)",
    title: "Electronic Auction Notification Requirements",
    lead: "Public Bodies must include at least the following details in their electronic auction notification:",
    listStyle: "alpha",
    items: [
      "Name and address of the Public Body.",
      "Type and detailed description of the items.",
      "Time period during which the items will be available for inspection and the location where the items can be viewed.",
      "Deadline for bidders to submit their bids.",
      "Date and time when the auction will be opened and closed.",
      "Explanation that the bid security will be forfeited if bidders withdraw after the auction opens.",
      "Deadline for settlement of the payment.",
      "Statement on the right of the Public Body to cancel the auction fully or partially.",
    ],
  },
  {
    id: "article-42",
    articleLabel: "Article 42",
    title: "Auction Procedures for Properties to be Disposed",
    listStyle: "numbered",
    items: [
      "The Property Administration Unit must open and close the auction on the electronic system based on the date and time specified in the auction document.",
      "Any bidder who fails to submit their private auction key within the designated time shall be considered to have withdrawn from the auction by their own consent.",
      "If there are insufficient bidders or the submitted bid price is not acceptable, the office has the right to reissue the auction notice or cancel the auction and use an alternative disposal method.",
      "If the highest bidder refuses to take delivery of the item, the Public Body may, after assessing the prior benefit and confirming the timeliness and legality of the price discount, declare the second highest bidder as the winner or call for a new auction.",
      "Any auction conducted through the government electronic property sale system must be carried out using electronic communication methods without the need for bidders to be physically present.",
      "The Property Administration Unit must hold a post-auction meeting and submit a report on the auction process and its implementation to the head of the Public Body.",
    ],
  },
  {
    id: "article-43",
    articleLabel: "Article 43",
    title: "Bid Security",
    listStyle: "numbered",
    items: [
      "The Public Body must require a bid security deposit based on the estimated value of the property to be disposed of, not less than 0.5% and not exceeding 2% of the estimated value. However, the auction security deposit shall not exceed Birr 100,000 (one hundred thousand birr).",
      "Without prejudice to sub-article 1 of this Article, for vehicles and special machinery to be disposed of by the Public Body, a bid security deposit of up to 5% of the total estimated value may be required. However, this deposit shall not exceed Birr 200,000 (two hundred thousand birr).",
      "The Public Body must specify the amount of the bid security deposit in the auction announcement and auction documents.",
      "As stipulated in this directive, any bidder participating in the government electronic sale or auction must submit the bid security deposit in cash to the Public Body.",
      "The unit managing the property must return the auction security deposit to bidders who did not win the auction after the complaint period has ended and the auction winner has been confirmed.",
      "If the winning bidder fails to take delivery of the property within the specified time limit, the bid security deposit submitted shall be forfeited.",
    ],
  },
  {
    id: "article-44",
    articleLabel: "Article 44",
    title: "Electronic Auction",
    lead: "Public Bodies must include the following points when conducting an electronic public auction:",
    listStyle: "alpha",
    items: [
      "The name and address of the Public Body.",
    ],
  },
];

interface AuctionNoticeRulesProps {
  headingLevel?: "h3" | "h4";
}

/**
 * Displays official electronic auction directive notice rules under a listing description.
 */
export function AuctionNoticeRules({
  headingLevel = "h3",
}: AuctionNoticeRulesProps) {
  const headingId = useId();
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
              Auction Notice &amp; Rules
            </HeadingTag>
            <p className={styles.noticeSubtitle}>
              Ministry of Finance Electronic Property Disposal Directive (Articles 41–44)
            </p>
          </div>
        </div>

        <div className={styles.noticeControls}>
          <span className={styles.noticeBadge}>Notice Form</span>
          <button
            type="button"
            onClick={handleToggleAll}
            aria-expanded={allOpen}
            className={styles.toggleAllButton}
          >
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
        </div>
      </div>

      <p className={styles.noticeIntro}>
        Official auction notice governing this listing. Bidders participating in
        the electronic auction must comply with the procedures, bid security
        rules, and settlement terms below:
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
              <span className={styles.articleTag}>{article.articleLabel}</span>
              <span>{article.title}</span>
            </summary>

            <div className={styles.articleBody}>
              {article.lead && (
                <p className={styles.articleLead}>{article.lead}</p>
              )}
              <ol
                className={`${styles.ruleList} ${
                  article.listStyle === "alpha"
                    ? styles.ruleListAlpha
                    : styles.ruleListNumbered
                }`}
              >
                {article.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
