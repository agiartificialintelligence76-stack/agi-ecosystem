// AGI Studio, the video studio (2026-11-29): what the page says, in one place. Plain words, sentence case, and always what to
// do next. Our server's answers are codes (server/vid-api.js); here they become sentences. Never the video service's name.
import { MODELS, RES, routeNo } from './catalog.js';

export const shortAddress = (a) => (a ? `${String(a).slice(0, 6)}…${String(a).slice(-4)}` : '');
export const LEVELS = { 1: 'Stranger', 2: 'Crush', 3: 'Soulmate' };
export const num = (n) => Number(n || 0).toLocaleString('en-US');
export const creditsText = (n) => `${num(n)} credit${Number(n) === 1 ? '' : 's'}`;
export const usd = (cents) => `$${(Number(cents || 0) / 100).toFixed(2)}`;
export const modelName = (id) => (id === 'upscale' ? 'Upscale' : MODELS[id]?.name || 'Video');
export const resLabel = (r) => RES[r]?.label || r;

// Why a prompt or a file was refused (server/vid-ai.js)
const RULE = {
  sexual: 'asks for something sexual. AGI Studio keeps everything PG-13.',
  minor: 'involves a child or a teen. AGI Studio never makes videos of minors.',
  famous: "names or shows a real public figure. Videos of famous people aren't allowed.",
  copyright: 'shows a well-known character or brand mascot. Use an original one instead.',
  hate: 'contains hate or harassment.',
  violence: 'contains gore or graphic violence.',
  other: "contains something that isn't allowed here.",
};
export const promptNo = (why) => `Your prompt ${RULE[why] || RULE.other}`;
export const fileNo = (why, kind = 'file') => {
  if (why === 'picture') return "That picture couldn't be read. Use a JPEG, PNG or WebP.";
  if (why === 'video') return "That video couldn't be read. Use an MP4, MOV or WebM.";
  if (why === 'audio') return "That sound couldn't be read. Use an MP3, WAV, M4A or OGG.";
  if (why === 'length') return 'Clips and sounds must be 2 to 30 seconds long.';
  if (why === 'size') return kind === 'image' ? 'That picture is too big. Use one under 12 MB.' : kind === 'audio' ? 'That sound is too big. Use one under 15 MB.' : 'That clip is too big. Use one under 40 MB.';
  if (why === 'frames' || why === 'parts') return "That upload didn't finish. Add it again.";
  return `That ${kind === 'image' ? 'picture' : kind === 'audio' ? 'sound' : 'clip'} ${RULE[why] || RULE.other}`;
};

// A shot the model can't make as set (catalog.js routeNo's reasons)
export function settingsNo(field, { model, res } = {}) {
  const m = MODELS[model]?.name || 'This model';
  if (field === 'res') return `${m} can't make ${resLabel(res)}. Pick another resolution.`;
  if (field === 'seconds') return `${m} can't make that length at ${resLabel(res)}. Change the length.`;
  if (field === 'ratio') return `${m} can't make that aspect ratio. Pick another one.`;
  if (field === 'img') return `${m} takes fewer images. Remove some.`;
  if (field === 'vid') return `${m} doesn't take that many reference clips at ${resLabel(res)}.`;
  if (field === 'aud') return `${m} doesn't take that many sounds.`;
  if (field === 'prompt') return 'Your prompt is too long for this model. Shorten it.';
  if (field === 'draft') return `Only ${MODELS['seedance-pro'].name} makes drafts.`;
  if (field === 'edit') return `${m} can't edit videos. Pick ${MODELS['seedance-pro'].name} or ${MODELS['seedance-flash'].name}.`;
  if (field === 'busy') return `${m} is busy right now. Try another model, or come back in a few minutes.`;
  return `${m} can't make this shot as set.`;
}
// What's wrong with a shot as the page sees it, before asking (null: nothing)
export function shotProblem(q, model) {
  for (const id of MODELS[model]?.routes || []) if (!routeNo(id, q)) return null;
  return routeNo(MODELS[model]?.routes?.[0], q);
}

// Our server's "no" (server/vid-api.js), as a sentence. d: its answer
export function errorText(d = {}, ctx = {}) {
  const e = d.error;
  if (e === 'short') return `You need ${creditsText(d.cost)} and have ${creditsText(d.have)}. Add credits to make it.`;
  if (e === 'price') return `The price changed to ${creditsText(d.cost)}. Check it and press Generate again.`;
  if (e === 'price_list') return "This model's price just changed at our video service, so it's paused until we update it. Pick another model.";
  if (e === 'tags') return `Your prompt points at ${(d.tags || []).join(', ')}, but nothing like that is attached. Remove the tag or attach the file.`;
  if (e === 'prompt_no') return promptNo(d.reason);
  if (e === 'settings') return settingsNo(d.field, ctx);
  if (e === 'model_busy') return settingsNo('busy', ctx);
  if (e === 'refs_long') return 'Your reference clips (or sounds) add up to more than 30 seconds. Use shorter ones.';
  if (e === 'too_many') return 'You already have 4 videos being made. Wait for one to finish.';
  if (e === 'cooldown') return 'Several videos were blocked by the safety check in a row. Wait a few minutes, tweak your prompt, and try again.';
  if (e === 'busy_day') return 'AGI Studio has made all the videos it can today. Come back tomorrow.';
  if (e === 'closed') return 'AGI Studio is private for now: only wallets on its list can make videos.';
  if (e === 'banned') return "This wallet can't make videos here. Open a support ticket on agi1.app if you think that's a mistake.";
  if (e === 'ai') return "Our safety check didn't answer. Try again in a minute.";
  if (e === 'service') return "The video service isn't taking videos right now. Nothing was charged. Try again later.";
  if (e === 'failed') return `${failText(d.reason)}${d.refunded ? ' Your credits are back.' : ''}`;
  if (e === 'upload') return "One of your files isn't ready yet, or it was refused. Check your attachments.";
  if (e === 'expired') return 'An attached file is more than 2 days old. Attach it again.';
  if (e === 'from') return "That video isn't available any more.";
  if (e === 'no_frame') return "That video has no last frame to continue from. Pick another one.";
  if (e === 'draft_old') return 'That draft is more than a day old. Make a new draft.';
  if (e === 'too_big') return ctx.tool === 'edit' ? 'That video is too big to edit.' : 'That video is too big to upscale.';
  if (e === 'edit_length') return 'A video to edit must be 4 to 30 seconds long.';
  if (e === 'link') return "That link can't be used. Paste a public https:// link to the file itself.";
  if (e === 'link_down') return "That link didn't answer. Check it, or save the file and upload it.";
  if (e === 'link_kind') return `That link isn't a ${ctx.kind === 'audio' ? 'sound (MP3, WAV, M4A or OGG)' : ctx.kind === 'video' ? 'clip (MP4, MOV or WebM)' : 'picture (JPEG, PNG or WebP)'}.`;
  if (e === 'res') return 'Pick a bigger size than the video already has.';
  if (e === 'seconds') return 'That length is too long for this tool.';
  if (e === 'busy') return 'AGI Studio is busy for a moment. Try again in a minute.';
  if (e === 'used') return 'That payment was already counted.';
  if (e === 'storage') return "Your video couldn't be read just now. Try again in a minute.";
  if (e === 'ticket') return 'That upload took too long. Add the file again.';
  if (e === 'human_check') return "Couldn't confirm you're human. Try again.";
  if (e === 'signed_out') return 'Your wallet session ended. Connect again.';
  if (e === 'adult') return 'Confirm you are 18 or older first.';
  if (e === 'not_ready') return 'Making videos opens very soon. Check back shortly.';
  if (e === 'edit_not_ready') return 'Editing a video opens very soon. Every other tool works now.';
  if (e === 'too_fast') return 'Slow down a little, then try again.';
  if (e === 'offline') return 'You seem to be offline. Check your connection.';
  if (e === 'consent') return 'Tick the box to confirm you may use this file.';
  if (e === 'type') return "That kind of file can't be used. Pictures: JPEG, PNG or WebP. Clips: MP4, MOV or WebM. Sounds: MP3, WAV, M4A or OGG.";
  if (e === 'refused') return fileNo(d.reason || d.why, ctx.kind);
  if (['size', 'length', 'picture', 'video', 'audio', 'frames', 'parts'].includes(e)) return fileNo(e, ctx.kind);
  if (e === 'no_usdg') return "Buying credits isn't switched on yet.";
  if (e === 'bad_tx') return "That doesn't look like a transaction link or ID. Paste it again, or leave it empty.";
  if (e === 'chain' || e === 'explorer') return "Robinhood Chain didn't answer. Try again in a minute.";
  if (e === 'making') return "It's still being made. Delete it once it's finished.";
  if (e === 'gone' || e === 'not_yours') return "That isn't here any more.";
  if (e === 'gifts_off' || e === 'gift_gone') return 'That gift link doesn’t work any more. Check you copied all of it.';
  if (e === 'gift_claimed') return 'That gift was already claimed.';
  if (e === 'gift_canceled') return 'Its sender took that gift back.';
  if (e === 'gift_expired') return 'That gift link ran out.';
  if (e === 'gift_own') return 'That’s your own gift link: send it to someone else.';
  if (e === 'gift_held' || e === 'gift_state') return 'That gift can’t be claimed right now. Try again in a minute.';
  if (e === 'ticket_topic') return 'Pick what it’s about.';
  if (e === 'ticket_empty') return 'Write what happened first.';
  if (e === 'ticket_long') return 'That’s too long: keep it under 1,000 characters.';
  if (e === 'too_many_open') return 'You already have 3 open tickets. Add to one of those instead.';
  if (e === 'ticket_too_many') return 'You’ve written a lot today. Try again tomorrow, or add to an open ticket.';
  if (e === 'ticket_busy_day') return 'The team has a lot of tickets today. Try again tomorrow.';
  if (e === 'ticket_closed') return 'That ticket is closed. Open a new one.';
  if (e === 'secret') return 'That looks like a seed phrase or a private key, so it wasn’t sent. Never share one: nobody from AGI Studio will ever ask.';
  // (2026-12-01) Canvas
  if (e === 'big') return 'This board is too big to save. Remove some nodes, or shorten long notes and prompts.';
  if (e === 'version') return 'This board was changed in another tab or on another device. Open it again to see the latest.';
  if (e === 'boards_many') return 'You have 50 boards, the most there can be. Delete one you don’t need first.';
  if (e === 'plan_short') return 'Describe your film in a sentence or two first.';
  if (e === 'plan_long') return 'That’s too long: describe your film in 1,200 characters at most.';
  if (e === 'plan_many') return 'You’ve planned 30 films today, the most for a day. Try again tomorrow.';
  if (e === 'plan_shots') return `With words that detailed, a film has ${d.most || 12} shots at most. Pick fewer shots, or shorter words.`;
  if (e === 'plan_film_long') return 'A film is 3 minutes at most, so it exports as one video. Pick fewer shots, or shorter ones.';
  if (e === 'direct_short') return 'Tell the AI Director what you want to write, rename, or change.';
  if (e === 'direct_long') return 'Keep each Director message under 2,000 characters.';
  if (e === 'direct_many') return 'You’ve reached today’s AI Director message limit. Try again tomorrow, or connect your own AI via MCP.';
  if (e === 'join_empty') return 'Add finished shots to the timeline first.';
  if (e === 'join_many') return 'A timeline joins 24 clips at most. Remove some first.';
  if (e === 'join_long') return 'A timeline joins 3 minutes at most. Remove a clip first.';
  if (e === 'join_big') return 'These clips are too big to join together. Remove a 4K clip, or join fewer at a time.';
  if (e === 'join_not_made') return 'Every clip on the timeline must be finished first.';
  if (e === 'join_making') return 'One of your timelines is being joined already. Wait for it to finish.';
  if (e === 'join_read' || e === 'no_ffmpeg') return 'Those clips couldn’t be joined. Try again, or download them one by one.';
  if (e === 'timeout') return 'Joining took too long. Try fewer or shorter clips.';
  if (e === 'join_slow') return 'These clips have different sizes or shapes, so each is made alike first, and that’s too much for one go. Join fewer at a time, or use shots of the same model, size and shape: those join in seconds.';
  return "Something went wrong. Try again in a minute.";
}

// Why a video couldn't be made (its error), as its tile says it
export function failText(why) {
  return {
    refused: 'The safety check refused it.',
    filtered: 'The model’s filter turned this shot down. Tweak the wording (avoid weapons, blades, or fire near people) and try again.',
    settings: "The model turned down this resolution or aspect ratio. Try another one, or another model.",
    timeout: 'It took too long.',
    expired: "It couldn't be saved in time.",
    busy: 'The video service was too busy.',
    service: 'The video service was unavailable.',
    too_big: 'It came out too big to keep.',
  }[why] || "The model couldn't make it.";
}

// Top-up check (server/credits.js checkTopup: its results' reasons)
const PAID = {
  pending: "It isn't on the chain yet. Give it a moment, then check again.",
  failed: 'That transaction failed on the chain, so nothing was paid.',
  nothing: "It didn't pay the studio: it went somewhere else, or it wasn't USDG.",
  other_wallet: 'It came from another wallet. Send from the wallet you connected.',
  too_old: 'It was sent more than 7 days ago.',
  used: 'That payment was already counted.',
  too_small: 'That payment is too small to count.',
  chain: "Robinhood Chain didn't answer just now. Check again in a minute.",
};
export function topupText(d) {
  if (d.added > 0) return `Payment found: ${creditsText(d.added)} added.${d.welcome ? ` Plus ${creditsText(d.welcome)} from your invite.` : ''}`;
  const first = (d.results || []).find((r) => !r.ok);
  if (first) return PAID[first.why] || errorText({ error: first.why });
  return d.source === 'explorer'
    ? "No new payment from your wallet yet. It can take a minute to show up: check again, or paste the transaction's link."
    : 'Nothing was counted.';
}

// How long ago, short ("2 min ago", "yesterday")
export function ago(ms, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 172800) return 'yesterday';
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
export const clock = (secs) => {
  const s = Math.max(0, Math.round(secs));
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `0:${String(s).padStart(2, '0')}`;
};
export const sizeText = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${Math.round(b / 1e6)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

export const PROMPT_HINTS = {
  text: 'Describe the shot: who or what, where, how the camera moves, the light and the mood.',
  image: 'Say what happens next in the picture: the motion, the camera, the mood.',
  frames: 'Describe how the first picture turns into the last one.',
  refs: 'Describe the shot and point at what you attached: @image1 wears the jacket from @image2, dancing to @audio1…',
  motion: 'Say who does the moves and where. The camera and timing come from your clip.',
  audio: 'Describe who sings or speaks and where. The motion follows your sound.',
  extend: 'Say what happens next, picking up from the last frame.',
  edit: 'Say what to change in @video1: replace the person with @image1, add snow, remove the sign…',
};
// Small phrases to add to a prompt (the shot builder)
export const SHOT_PHRASES = {
  Camera: ['slow dolly in', 'orbit around the subject', 'handheld, slight shake', 'drone shot rising', 'locked-off tripod shot', 'whip pan', 'low angle tracking shot'],
  Light: ['golden hour backlight', 'soft overcast light', 'neon signs at night', 'hard noon sun', 'candlelight', 'moody rim light'],
  Lens: ['35mm lens, shallow depth of field', 'anamorphic, lens flares', 'macro close-up', 'wide angle', '85mm portrait lens'],
  Look: ['shot on film, fine grain', 'cinematic color grade', 'documentary style', 'hand-drawn anime style', 'claymation', 'photoreal'],
};

// Support tickets (server/inf-team.js): what each is about, and where it stands
export const TICKET_TOPICS = {
  payment: 'Credits or a payment',
  making: 'A video, or one that wasn’t made',
  account: 'My wallet, or a ban',
  bug: 'Something broke',
  other: 'Something else',
};
export const TICKET_STATUS = { open: 'Waiting for the team', answered: 'The team answered', closed: 'Closed' };
