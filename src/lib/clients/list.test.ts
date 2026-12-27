import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { mapClientListItems } from "./list";

describe("mapClientListItems", () => {
  it("preserva a ordem e os campos exibidos, com ou sem logo e website", () => {
    const clients = mapClientListItems([
      {
        id: "client-1",
        name: "Alfa",
        logo_url: "client-1/logo.webp",
        website: "https://alfa.example.com",
        is_active: true,
        client_platforms: [{ count: 3 }],
      },
      {
        id: "client-2",
        name: "Beta",
        logo_url: null,
        website: null,
        is_active: true,
        client_platforms: [],
      },
    ]);

    assert.deepEqual(clients, [
      {
        id: "client-1",
        name: "Alfa",
        logo_url: "client-1/logo.webp",
        website: "https://alfa.example.com",
        is_active: true,
        platform_count: 3,
      },
      {
        id: "client-2",
        name: "Beta",
        logo_url: null,
        website: null,
        is_active: true,
        platform_count: 0,
      },
    ]);
  });

  it("preserva clientes inativos e seus contadores de plataformas", () => {
    const clients = mapClientListItems([
      {
        id: "client-inactive",
        name: "Cliente sintético",
        logo_url: null,
        website: null,
        is_active: false,
        client_platforms: [{ count: 2 }],
      },
    ]);

    assert.deepEqual(clients, [
      {
        id: "client-inactive",
        name: "Cliente sintético",
        logo_url: null,
        website: null,
        is_active: false,
        platform_count: 2,
      },
    ]);
  });
});
