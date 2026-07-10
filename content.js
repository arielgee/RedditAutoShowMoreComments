"use strict";

(function() {

	const BUTTON_TEXT_TO_CLICK = [
		"more replies",
		"1 more reply",
		"View more comments",
	];

	let m_bExpandCollapsedThreads;
	let m_mutationObserver;

	initialization();

	////////////////////////////////////////////////////////////////////////////////////
	async function initialization() {

		await getOptions();

		clickAll();

		browser.storage.onChanged.addListener(onStorageChange);

		m_mutationObserver = new MutationObserver(clickAll);
		m_mutationObserver.observe(document.body, { childList: true, subtree: true });
	}

	////////////////////////////////////////////////////////////////////////////////////
	async function getOptions() {
		const options = await browser.storage.local.get(OPTION_DEFAULTS);
		m_bExpandCollapsedThreads = options[OPTION_KEY_EXPAND_COLLAPSED_THREADS];
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onStorageChange(changes, areaName) {
		if( areaName === "local" && changes[OPTION_KEY_EXPAND_COLLAPSED_THREADS] ) {
			m_bExpandCollapsedThreads = changes[OPTION_KEY_EXPAND_COLLAPSED_THREADS].newValue;
			if( m_bExpandCollapsedThreads ) {
				clickAll();
			}
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function clickAll() {
		if( m_bExpandCollapsedThreads ) {
			document.body.querySelectorAll("summary:not([data-webext-rasmc-clicked])").forEach(clickSummary);
		}
		document.body.querySelectorAll("button:not([data-webext-rasmc-clicked])").forEach(clickButton);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function clickButton(button) {
		const isVisible = (button.offsetParent !== null);
		const isClickable = BUTTON_TEXT_TO_CLICK.some((t) => button.innerText.includes(t));

		if( isVisible && isClickable ) {
			button.setAttribute("data-webext-rasmc-clicked", "true");
			button.click();
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function clickSummary(summary) {
		const isVisible = (summary.offsetParent !== null);
		const isClickable = (summary.querySelector("svg[icon-name='add-circle']") !== null);
		const isOpened = summary.parentElement.hasAttribute("open");

		if( isVisible && isClickable && !isOpened ) {
			summary.setAttribute("data-webext-rasmc-clicked", "true");
			summary.click();
		}
	}
})();
