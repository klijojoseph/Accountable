import { date, dateTime, money, moneyShort, shortDate } from "./format";

describe("money", () => {
  it("shows whole dollars with thousands separators", () => {
    expect(money(12_500_00)).toBe("$12,500");
    expect(money(0)).toBe("$0");
    expect(money(999_999_00)).toBe("$999,999");
  });

  it("switches to millions with one decimal place at one million", () => {
    expect(money(1_000_000_00)).toBe("$1.0M");
    expect(money(1_234_567_00)).toBe("$1.2M");
  });

  it("rounds cents to whole dollars", () => {
    expect(money(2_500_25)).toBe("$2,500");
    expect(money(2_500_50)).toBe("$2,501");
  });
});

describe("dates", () => {
  it("shows a calendar date in US style", () => {
    expect(date("2026-12-03")).toBe("Dec 3, 2026");
    expect(date("2027-01-15")).toBe("Jan 15, 2027");
  });

  it("shows a date-time with a 12-hour clock", () => {
    expect(dateTime("2026-12-03T14:15:00")).toBe("Dec 3, 2026, 2:15 PM");
    expect(dateTime("2026-12-03T00:05:00")).toBe("Dec 3, 2026, 12:05 AM");
    expect(dateTime("2026-12-03T12:00:00")).toBe("Dec 3, 2026, 12:00 PM");
  });
});

describe("moneyShort", () => {
  it("shortens to thousands and millions for chart axes", () => {
    expect(moneyShort(60_000_00)).toBe("$60K");
    expect(moneyShort(1_200_000_00)).toBe("$1.2M");
    expect(moneyShort(450_00)).toBe("$450");
  });
});

describe("shortDate", () => {
  it("shows month and day without the year", () => {
    expect(shortDate("2026-12-02")).toBe("Dec 2");
  });
});
