"use strict";

(function() {

	const BUTTON_TEXT_TO_CLICK = [
		"more replies",
		"1 more reply",
		"View more comments",
	];
	const CLICKED_MARKER_ATTR = "data-webext-rasmc-clicked";

	const m_observedintersectionTargets = new Set();	// IntersectionObserver has no API to list its observed targets
	const m_pendingAddedNodes = new Set();
	const m_clickQueue = [];

	let m_rateProfile;
	let m_bExpandCollapsedThreads;

	let m_intersectionObserver;
	let m_mutationObserver;
	let m_clickTimeoutId = 0;
	let m_rafId = 0;

	// let m_clickCount = 0;

	let HighRateLimiter = null;

	initialization();

	////////////////////////////////////////////////////////////////////////////////////
	async function initialization() {

		await getOptions();

		browser.storage.local.onChanged.addListener(onLocalStorageChange);

		m_intersectionObserver = new IntersectionObserver(onIntersection, { threshold: 0, delay: 0 });	// 'delay' : Browser compatibility Firefox 163 (Release date: 2027-01-12)
		observeComments();

		m_mutationObserver = new MutationObserver(scheduleObserveComments);
		m_mutationObserver.observe(document.body, { childList: true, subtree: true });

		// cleanup old targets periodically
		setInterval(observedTargetsMaintenance, 60000);
	}

	////////////////////////////////////////////////////////////////////////////////////
	// get options from storage
	async function getOptions() {
		const options = await browser.storage.local.get(OPTION_DEFAULTS);

		applyRateProfile(options[OPTION_KEY_RATE_PROFILE]);
		m_bExpandCollapsedThreads = options[OPTION_KEY_EXPAND_COLLAPSED_THREADS];
	}

	////////////////////////////////////////////////////////////////////////////////////
	function applyRateProfile(name) {
		m_rateProfile = Object.hasOwn(RateProfile, name) ? RateProfile[name] : RateProfile.Balanced;

		if(HighRateLimiter === null) {
			HighRateLimiter = createHighRateLimiter(m_rateProfile.limit, m_rateProfile.windowFrame_ms);
		} else {
			HighRateLimiter.setLimits(m_rateProfile.limit, m_rateProfile.windowFrame_ms);
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	// handle storage changes for options
	function onLocalStorageChange(changes) {

		if(changes[OPTION_KEY_RATE_PROFILE]) {
			applyRateProfile(changes[OPTION_KEY_RATE_PROFILE].newValue);
			clearTimeout(m_clickTimeoutId);		// reschedule a pending click using the new timing
			m_clickTimeoutId = 0;
			scheduleNextProcessClickQueue();
		}

		if(changes[OPTION_KEY_EXPAND_COLLAPSED_THREADS]) {
			m_bExpandCollapsedThreads = changes[OPTION_KEY_EXPAND_COLLAPSED_THREADS].newValue;
			if(m_bExpandCollapsedThreads) {
				observeSummaries(document.body);
			}
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	// schedule observing comments in added nodes
	function scheduleObserveComments(mutationRecords) {

		for(let i=0, ilen=mutationRecords.length; i<ilen; ++i) {
			const addedNodes = mutationRecords[i].addedNodes;
			for(let j=0, jlen=addedNodes.length; j<jlen; ++j) {

				if(addedNodes[j].nodeType === Node.ELEMENT_NODE) {
					m_pendingAddedNodes.add(addedNodes[j]);
				}
			}
		}

		if( m_rafId || m_pendingAddedNodes.size === 0 ) return;

		m_rafId = requestAnimationFrame(() => {
			m_rafId = 0;

			const nodes = Array.from(m_pendingAddedNodes);
			m_pendingAddedNodes.clear();

			for(let i=0, len=nodes.length; i<len; ++i) {
				if(nodes[i].isConnected) {
					observeComments(nodes[i]);
				}
			}
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	// observe comments (buttons & summaries) in added nodes or document body
	function observeComments(root = document.body) {
		observeButtons(root);
		if(m_bExpandCollapsedThreads) {
			observeSummaries(root);
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	// observe new buttons in added nodes or document body
	function observeButtons(root) {
		querySelectorAllWithSelf(root, `button:not([${CLICKED_MARKER_ATTR}])`).forEach(button => {
			if(isButtonClickable(button)) {
				intersectionObserver_observe(button);
			}
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	// observe new summaries in added nodes or document body
	function observeSummaries(root) {
		querySelectorAllWithSelf(root, `summary:not([${CLICKED_MARKER_ATTR}])`).forEach(summary => {
			if(isSummaryClickable(summary)) {
				intersectionObserver_observe(summary);
			}
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	// handle intersection events; add to click queue if visible
	function onIntersection(entries) {

		for(let i=0, len=entries.length; i<len; ++i) {

			if(entries[i].isIntersecting) {

				const target = entries[i].target;
				if(isTargetClickable(target)) {

					m_clickQueue.push(target);
					if(m_clickQueue.length > 15) {
						m_intersectionObserver.observe(m_clickQueue.shift());		// drop the oldest but re-observe it
					}
				}
				intersectionObserver_unobserve(target);
				scheduleNextProcessClickQueue();
			}
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	// schedule next click if needed
	function scheduleNextProcessClickQueue() {

		if( !!m_clickTimeoutId || m_clickQueue.length === 0 ) return;

		const jitter = m_rateProfile.clickDelay_ms * (0.7 + Math.random() * 0.6);
		const required = HighRateLimiter.waitTime() + (Math.random() * 150);
		m_clickTimeoutId = setTimeout(processClickQueue, Math.ceil(Math.max(jitter, required)));
	}

	////////////////////////////////////////////////////////////////////////////////////
	// process next target in queue if visible
	function processClickQueue() {

		m_clickTimeoutId = 0;

		const target = pickNextTargetInQueue();

		if( !!target && target.isConnected ) {
			if( !isTargetClickable(target) || target.hasAttribute(CLICKED_MARKER_ATTR) ) {
				// do nothing
			} else if(isNearViewport(target)) {

				target.setAttribute(CLICKED_MARKER_ATTR, "true");
				target.click();

				HighRateLimiter.record();
				// ++m_clickCount;
				// if(HighRateLimiter.isHigh()) {
				// 	console.log(`[RASMC] %cHIGH-RATE %c${m_rateProfile.name}%c clicks=%c${m_clickCount}%c wait=%c${HighRateLimiter.waitTime()}`, "color:red", "color:orange", "", "color:lightgreen", "", "color:lightgreen");
				// }

			} else {
				intersectionObserver_observe(target);		// scrolled away, retry when visible again
			}
		}
		scheduleNextProcessClickQueue();
	}

	////////////////////////////////////////////////////////////////////////////////////
	// pick next target from queue that is closest to top of viewport
	function pickNextTargetInQueue() {

		let best = -1;
		let bestTop = Infinity;

		for(let i=0, len=m_clickQueue.length; i<len; ++i) {
			const r = m_clickQueue[i].getBoundingClientRect();
			if( r.bottom > 0 && r.top < innerHeight && r.top < bestTop ) {
				best = i;
				bestTop = r.top;
			}
		}
		return best >= 0 ? m_clickQueue.splice(best, 1)[0] : m_clickQueue.shift();	// if none found, take the oldest
	}

	////////////////////////////////////////////////////////////////////////////////////
	function isTargetClickable(t) {
		return ( t.tagName === "BUTTON" && isButtonClickable(t) ) || ( m_bExpandCollapsedThreads && t.tagName === "SUMMARY" && isSummaryClickable(t) );
	}

	////////////////////////////////////////////////////////////////////////////////////
	function isButtonClickable(button) {
		const buttonText = button.textContent.trim();
		return BUTTON_TEXT_TO_CLICK.some(t => buttonText.includes(t) );
	}

	////////////////////////////////////////////////////////////////////////////////////
	function isSummaryClickable(summary) {
		const isOpened = summary.parentElement?.hasAttribute("open");
		return !isOpened && !!(summary.querySelector("svg[icon-name='add-circle']"));
	}

	////////////////////////////////////////////////////////////////////////////////////
	function isNearViewport(target) {
		const r = target.getBoundingClientRect();
		return r.bottom > -500 && r.top < innerHeight + 500;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function intersectionObserver_observe(target) {
		m_intersectionObserver.observe(target);
		target["rasmc_observed_timestamp"] = performance.now();
		m_observedintersectionTargets.add(target);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function intersectionObserver_unobserve(target) {
		m_intersectionObserver.unobserve(target);
		m_observedintersectionTargets.delete(target);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function querySelectorAllWithSelf(root, selector) {
		const elements = Array.from(root.querySelectorAll(selector));
		if(root.matches(selector)) {
			elements.unshift(root);
		}
		return elements;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function observedTargetsMaintenance() {
		const now = performance.now();
		const staleTargets = [...m_observedintersectionTargets].filter(target => {
			return (now - (target["rasmc_observed_timestamp"]||0) > 60000) && (target.offsetParent === null);	// old and hidden
		});
		staleTargets.forEach(target => intersectionObserver_unobserve(target) );
	}

	////////////////////////////////////////////////////////////////////////////////////
	function createHighRateLimiter(limit, msWindowFrame) {
		let times = new Array(limit).fill(-Infinity);
		let oldestIdx = 0;
		return {
			setLimits(newLimit, msNewWindowFrame) {
				// keep the recent click history so switching limits does not allow an extra burst
				const history = times.slice(oldestIdx).concat(times.slice(0, oldestIdx)).slice(-newLimit);	// oldest to newest
				times = new Array(newLimit - history.length).fill(-Infinity).concat(history);
				oldestIdx = 0;
				limit = newLimit;
				msWindowFrame = msNewWindowFrame;
			},
			isHigh() {
				return performance.now() - times[oldestIdx] < msWindowFrame;
			},
			record() {
				times[oldestIdx] = performance.now();
				oldestIdx = (oldestIdx + 1) % limit;
			},
			waitTime() {
				return Math.max(0, times[oldestIdx] + msWindowFrame - performance.now()); // times[idxLast] is the oldest entry
			}
		};
	}
})();
