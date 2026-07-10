"use strict";

const checkbox = document.getElementById("expand-collapsed-threads");

browser.storage.local.get(OPTION_DEFAULTS).then((options) => {

	checkbox.checked = options[OPTION_KEY_EXPAND_COLLAPSED_THREADS];
	checkbox.addEventListener("change", async () => {
		await browser.storage.local.set({
			[OPTION_KEY_EXPAND_COLLAPSED_THREADS]: checkbox.checked,
		});
	});
});

