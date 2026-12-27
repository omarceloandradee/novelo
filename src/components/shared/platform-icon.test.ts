import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { PlatformIcon } from "./platform-icon";

test("platform logos render as deterministic image sources without inline Iconify hydration", () => {
  const markup = renderToStaticMarkup(
    createElement(PlatformIcon, { platform: "instagram", size: 32 }),
  );

  assert.match(markup, /<img\b/);
  assert.match(markup, /data:image\/svg\+xml;charset=utf-8,%3Csvg/);
  assert.doesNotMatch(markup, /dangerouslySetInnerHTML|<svg\b/);
  assert.match(markup, /width="32"/);
  assert.match(markup, /height="32"/);
  assert.match(markup, /aria-hidden="true"/);
});

test("platform logos keep an accessible name when requested", () => {
  const markup = renderToStaticMarkup(
    createElement(PlatformIcon, {
      platform: "google-analytics",
      label: "Google Analytics",
    }),
  );

  assert.match(markup, /alt="Google Analytics"/);
  assert.match(markup, /role="img"/);
  assert.doesNotMatch(markup, /aria-hidden/);
});
