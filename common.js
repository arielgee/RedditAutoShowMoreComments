"use strict";

// Formulas:
//	[+] Burst Pace (clicks/sec) = 1,000 ms / clickDelay_ms
//	[+] Sustained Rate (clicks/min) = (limit / msWindowFrame) * 60,000 ms
const RateProfile = {
	Turbo:      { clickDelay_ms: 200, limit: 30, windowFrame_ms: 10_000, name: "Turbo", description: "fastest, not recommended, up to 180 clicks/min" },	// Burst pace:  5.0 clicks/s; Sustained rate: 180/min
	Aggressive: { clickDelay_ms: 250, limit: 26, windowFrame_ms: 12_000, name: "Aggressive", description: "faster, up to 130 clicks/min" },					// Burst pace:  4.0 clicks/s; Sustained rate: 130/min
	Balanced:   { clickDelay_ms: 303, limit: 19, windowFrame_ms: 14_250, name: "Balanced", description: "recommended, up to 80 clicks/min" },				// Burst pace: ~3.3 clicks/s; Sustained rate:  80/min
	Measured:   { clickDelay_ms: 370, limit: 16, windowFrame_ms: 16_000, name: "Measured", description: "slower, up to 60 clicks/min" },					// Burst pace: ~2.7 clicks/s; Sustained rate:  60/min
	Cautious:   { clickDelay_ms: 454, limit: 12, windowFrame_ms: 18_000, name: "Cautious", description: "slowest, up to 40 clicks/min" },					// Burst pace: ~2.2 clicks/s; Sustained rate:  40/min
};

const OPTION_KEY_RATE_PROFILE = "rateProfile";
const OPTION_KEY_EXPAND_COLLAPSED_THREADS = "expandCollapsedCommentThreads";

const OPTION_DEFAULTS = {
	[OPTION_KEY_EXPAND_COLLAPSED_THREADS]: true,
	[OPTION_KEY_RATE_PROFILE]: "Balanced",
};
