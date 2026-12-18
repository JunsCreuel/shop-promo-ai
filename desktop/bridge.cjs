// 사이트 화면과 주고받는 값의 모양과 길이 확인 (형식은 src/lib/studio/bridge.ts)
const PHASES = ["idle", "talk", "reading", "making", "photo", "drawing", "done", "failed"];
const STATES = ["loading", "done", "error"];
const FIX_MAX = 400;
const text = (v, most) => (typeof v === "string" ? v.slice(0, most) : "");
const list = (v, most) => (Array.isArray(v) ? v.slice(0, most) : []);
const count = (v) => Number.isInteger(v) && v >= 0 && v < 100;

function cleanState(s) {
  if (!s || typeof s !== "object" || !PHASES.includes(s.phase)) return null;
  return {
    phase: s.phase,
    ready: s.ready === true,
    asking: s.asking === true,
    why: text(s.why, 300),
    cost: { make: text(s.cost?.make, 60), fix: text(s.cost?.fix, 60), retry: text(s.cost?.retry, 60), more: text(s.cost?.more, 60) },
    more: s.more === true,
    photos: count(s.photos) ? s.photos : 0,
    rows: s.rows === null ? null : list(s.rows, 20).map((r) => ({ key: text(r?.key, 30), label: text(r?.label, 40), value: text(r?.value, 1000) })),
    said: s.said === null ? null : list(s.said, 40).map((v) => text(v, 2000)).filter(Boolean),
    slots: list(s.slots, 10).filter((x) => count(x?.slot) && STATES.includes(x.state)).map((x) => ({ slot: x.slot, state: x.state, look: text(x.look, 40), src: text(x.src, 300), prev: text(x.prev, 300), message: text(x.message, 300) })),
  };
}

const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
function cleanCommand(c) {
  switch (c?.do) {
    case "make":
    case "more":
    case "stop":
    case "retry":
      return { do: c.do };
    case "say":
      return text(c.text, 800).trim() ? { do: "say", text: text(c.text, 800).trim() } : null;
    case "photos": {
      const photos = list(c.photos, 3).filter((p) => typeof p === "string" && p.length < 4_000_000 && PHOTO.test(p));
      return photos.length ? { do: "photos", photos } : null;
    }
    case "pick":
      return count(c.slot) ? { do: "pick", slot: c.slot } : null;
    // 긴 요청은 잘라 보내지 않고 거절한다. 잘린 채 그려지면 안 된다
    case "fix": {
      if (!count(c.slot) || typeof c.text !== "string" || !c.text.trim() || c.text.length > FIX_MAX) return null;
      if (c.photo === undefined) return { do: "fix", slot: c.slot, text: c.text.trim() };
      // 사진이 맞지 않으면 사진 없이 그리지 않고 거절한다
      return typeof c.photo === "string" && c.photo.length < 4_000_000 && PHOTO.test(c.photo) ? { do: "fix", slot: c.slot, text: c.text.trim(), photo: c.photo } : null;
    }
    default:
      return null;
  }
}
module.exports = { cleanState, cleanCommand, FIX_MAX };
