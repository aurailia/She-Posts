// What's new: shows once after an update, and any time from Manage.
var SM_NOTES = [
  { v: "1.6.3", d: "December 2026", items: [
    "She Manages now comes with Embody Wealth Premium and VIP too, as well as She Promotes\u2122 VIP.",
    "In both communities? It asks once where you got She Manages, so your reviews and ideas go to the right place. Change it anytime in Manage.",
    "Inbox only shows comments still waiting on you. If you already replied in Skool, it moves off, unless they wrote back after you.",
    "Welcome and Upgrades now have Free, Premium and VIP filters at the top, so you can see just the people you want.",
    "New since you last looked: Community Earnings and Referral Earnings show a little +number in the menu when money came in, and each tile shows how many payments are new since your last visit.",
    "What Skool charged your members for this year and all time now includes members who have left, so it's never less than what landed in your bank."
  ] },
  { v: "1.6.2", d: "December 2026", items: [
    "Pings now stay with their community. Someone who joins Embody Wealth shows up on Embody Wealth's Today, not on every community.",
    "The community picker shows how many new pings each community has, like Embody Wealth · 1 new. Today also shows a little button to jump to a community with new pings.",
    "No more double pings. If She Manages already told you about someone joining or upgrading, it won't tell you again, even after you tap Update.",
    "The celebration banner now drops in when you come back to She Manages, so you don't miss it when a ping comes in while you're on another tab."
  ] },
  { v: "1.6.1", d: "December 2026", items: [
    "Welcome and Upgrades now live inside the new Members page, as tabs at the top. The number next to Members in the sidebar adds up everyone waiting on a welcome or a celebration.",
    "Each member card now shows her level, any perks waiting or given, and the answers she gave when she asked to join. Tap Show to open them. Email addresses in answers are always hidden.",
    "New perk option: Just because. Make a perk you give by hand to anyone you choose, with no upgrade or level needed.",
    "New Members page. Filter by VIP, Premium, Free and more, or search by name. Keep private notes on anyone, give someone a perk by hand, or add a reminder to reach out. Reminders show up in your To do and your 3 for today on the day you pick.",
    "A weekly Back up She Manages reminder in your 3 for today. Tap Back up now and it takes you right there. Every backup now has the same name, so you keep just one in your She Manages folder.",
    "A monthly renewal that's still going through no longer shows up as a new upgrade.",
    "In your 3 for today, each button now says where it takes you. When a to-do is about someone, like showing a member some love before renewal, you get a link to her profile instead.",
    "The links in your growth plan now take you where they say, and it won't suggest starting a giveaway when you already have one.",
    "A little celebration drops in at the top when someone joins, joins as Premium or VIP, upgrades, when referral money comes in and when you hit a goal. Tap View to go right to it. Missed one while She Manages was closed? It shows when you open it.",
    "Tapping Update now tells you about new members and upgrades it finds too, with a sound, and adds them to your pings.",
    "A little gold number on the She Manages icon shows how many new pings came in since you last opened it.",
    "All your communities together shows what landed in your bank, with what Skool charged your members underneath.",
    "Your Skool deposits shows every month and every year, not just the last 12 months.",
    "Share an idea or report an issue right from the menu. It comes straight to Aurailia.",
    "Loving She Manages? There's a spot in the menu to leave a review.",
    "On Today, each thing waiting on you has its own button that takes you straight there: upgrades, welcomes, replies or perks.",
    "Someone who joins free and upgrades later now shows up as an upgrade to celebrate, even if you already welcomed her."
  ] },
  { v: "1.6.0", d: "December 2026", items: [
    "A new Inbox: comments, mentions and messages from Skool that are waiting on you, across all your communities.",
    "Reply right inside She Manages. Nothing is sent until you tap Send.",
    "Every item has a link to the post or conversation, and Replied keeps what you sent with a See it in Skool link.",
    "Mark done for anything you've handled another way.",
    "Tapping a tab in the menu now takes you to the top of that page.",
    "Bold, italic, ✦ and emojis in your replies. For a photo or voice note, one tap copies your reply and opens it in Skool.",
    "Heard a ping but missed the pop-up? Today now shows what it was, and Manage keeps your last 10 pings.",
    "Your 3 for today now picks the three things that move your community forward most, like upgrades to celebrate, people waiting on a reply and members who've gone quiet. It changes every day.",
    "A cleaner giveaway page: each place has its own card with the prize, the numbers sit in one tidy row, and the extra buttons tuck into More options.",
    "Paid members now matches Skool: everyone on a paid level, split into paying, on a trial and free access.",
    "New sounds: a ding-dong doorbell for new members, wind chimes for perks, a harp sweep for giveaway entries, and a trophy fanfare when you hit a goal."
  ] },
  { v: "1.5.1", d: "December 2026", items: [
    "Community Earnings now shows the community you picked first. All your communities together moved to the bottom.",
    "Clearer buttons: Mark welcomed, Mark celebrated and Mark as given.",
    "Edit a perk: change its name, link or who gets it, without deleting it. Giveaway rewards using that perk update too.",
    "Perks list each person once, even if she qualifies more than one way, and show how many are still to give for each reason.",
    "Small polish on To do: clearer links and perk names.",
    "A What's new card like this one, so you always know what changed.",
    "The version number now shows under the name.",
    "Your setup (communities, giveaways, perks, goals and notes) is now also saved to your Chrome account, so it comes back on its own if She Manages is ever removed and added again.",
    "After you add a community, you stay in Manage so you can add the next one. And She Manages remembers which page you were on."
  ] },
  { v: "1.5.0", d: "December 2026", items: [
    "A brand new look: plum menu, gold accents and easier-to-read text.",
    "Your growth plan: what's working, plus three moves for this week, from your own numbers. Find it on Today and in Growth.",
    "Your deposits: your Skool balance, next payout and what's still pending, right in Community Earnings.",
    "Updating no longer darkens the screen. A slim gold line shows it's working while you keep going.",
    "Welcomes now count tags anywhere in long posts."
  ] }
];
function smVerNum(v) { return String(v || "0").split(".").map(function (x) { return ("000" + x).slice(-3); }).join("."); }
function smNotesSince(seen) { return SM_NOTES.filter(function (n) { return !seen || smVerNum(n.v) > smVerNum(seen); }); }
function smNotesHtml(list) {
  return list.map(function (n) {
    return '<div class="wn-ver"><div class="wn-v">Version ' + n.v + "</div><ul>" + n.items.map(function (i) { return "<li>" + i.replace(/[<>&]/g, "") + "</li>"; }).join("") + "</ul></div>";
  }).join("");
}
function smShowNotes(list, onClose) {
  if (!list.length) return;
  var w = document.createElement("div"); w.className = "wn-wrap";
  w.innerHTML = '<div class="wn-card" role="dialog" aria-label="What’s new"><div class="wn-top">✦</div><h2>She Manages just got better</h2><p class="wn-sub">Here’s what’s new since you last opened it.</p>' + smNotesHtml(list.slice(0, 3)) + '<div class="wn-row"><button class="btn gold" type="button" data-wn="ok">Got it</button></div></div>';
  document.body.appendChild(w);
  w.addEventListener("click", function (e) { if (e.target === w || e.target.getAttribute("data-wn") === "ok") { w.remove(); if (onClose) onClose(); } });
}

// Version line under the name, so you always know which copy you're looking at
(function () {
  try {
    var m = chrome.runtime.getManifest(), el = document.getElementById("verLine");
    if (el && m) el.textContent = "Version " + m.version + (m.update_url ? "" : " \u00b7 Testing copy");
    if (m && !m.update_url) {
      var bn = document.createElement("div"); bn.className = "testbanner";
      bn.textContent = "Testing copy. Anything you set up here stays in this copy only. Your real She Manages is the one from the Chrome store.";
      document.body.insertBefore(bn, document.body.firstChild);
    }
  } catch (e) {}
})();
// Share an idea links carry your version, so Aurailia knows which one you're on
(function () { try { var v = chrome.runtime.getManifest().version; ["ideaLink", "ideaLink2"].forEach(function (id) { var a = document.getElementById(id); if (a) a.href += "&v=" + encodeURIComponent(v); }); } catch (e) {} })();
