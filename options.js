"use strict";

const selectRateProfile = document.getElementById("rate-profile");
const checkboxExpandCollapsedThreads = document.getElementById("expand-collapsed-threads");


selectRateProfile.replaceChildren();
for(let i=0, len=Object.values(RateProfile).length; i<len; ++i) {
	const p = Object.values(RateProfile)[i];
	selectRateProfile.append(new Option(`${p.name}\u2002–\u2002${p.description}`, p.name));
}


browser.storage.local.get(OPTION_DEFAULTS).then((options) => {

	selectRateProfile.value = options[OPTION_KEY_RATE_PROFILE];
	selectRateProfile.addEventListener("change", async () => {
		await browser.storage.local.set({
			[OPTION_KEY_RATE_PROFILE]: selectRateProfile.value,
		});
	});

	checkboxExpandCollapsedThreads.checked = options[OPTION_KEY_EXPAND_COLLAPSED_THREADS];
	checkboxExpandCollapsedThreads.addEventListener("change", async () => {
		await browser.storage.local.set({
			[OPTION_KEY_EXPAND_COLLAPSED_THREADS]: checkboxExpandCollapsedThreads.checked,
		});
	});
});
