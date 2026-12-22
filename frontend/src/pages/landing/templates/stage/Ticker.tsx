import { BadgeCheck } from "lucide-react";

// Illustrative activity, not live data: the sort of thing an organizer sees
// scroll past on event day.
const FEED: [string, string, string][] = [
  ["Meera Patel", "booked stall B-02", "$4,800"],
  ["Sophie", "bought a delegate pass", "$180"],
  ["Patel family", "RSVP'd", "4 coming"],
  ["A. Okonkwo", "checked in at Gate 2", "✓"],
  ["Bright AV", "sent a quote for the main stage", "$6,200"],
  ["Rohan", "booked stall A-05", "$3,200"],
  ["Anand Kumar", "claimed coupon EARLY10", "−10%"],
  ["Agent Divya", "brought 3 new exhibitors", "+3"],
  ["Helios Corp", "became a sponsor", "$8,000"],
  ["Round table 7", "seated 10 of 10", "full"],
];

export function Ticker() {
  const row = (aria: boolean) => (
    <div aria-hidden={aria || undefined}>
      {FEED.map(([who, what, amt]) => (
        <span key={`${aria}-${who}`}>
          <BadgeCheck size={15} />
          <b>{who}</b> {what} <i>{amt}</i>
        </span>
      ))}
    </div>
  );
  return (
    <div className="sg-ticker" aria-label="Example activity on an event day">
      <div className="sg-ticker-t">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
