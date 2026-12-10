import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PrivacyView from "./PrivacyView";
import { PRIVACY_CONTACT } from "../../legal/privacy";

describe("PrivacyView", () => {
  it("offers the contact address as a link, where privacy questions are asked", () => {
    // Act
    const markup = renderToStaticMarkup(createElement(PrivacyView, { language: "fr" }));

    // Assert
    expect(markup).toContain(`href="mailto:${PRIVACY_CONTACT}"`);
  });
});
