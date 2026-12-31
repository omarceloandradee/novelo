import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ClientLogo } from "./client-logo";

test("renders the client initials as an image fallback when a logo URL exists", () => {
  const imageUrl =
    "http://127.0.0.1:54321/storage/v1/object/public/client-logos/synthetic/logo.png";
  const markup = renderToStaticMarkup(
    createElement(ClientLogo, { name: "Cliente Sintético", url: imageUrl }),
  );

  assert.match(markup, /CS/);
  assert.doesNotMatch(markup, /_next\/image/);
});

test("renders initials when no logo path is available", () => {
  const markup = renderToStaticMarkup(
    createElement(ClientLogo, { name: "Cliente Sintético", url: null }),
  );

  assert.match(markup, /CS/);
});
