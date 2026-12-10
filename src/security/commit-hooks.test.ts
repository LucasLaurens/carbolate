/**
 * The two husky hooks, run against simulated identities and messages: an outside
 * contributor commits, a work or AI identity does not. Both used to refuse
 * anyone but the maintainer, which an open repository cannot ship.
 */
import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const runIdentityCheck = (name: string, email: string) =>
  spawnSync("sh", ["scripts/check-commit-identity.sh"], {
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: name,
      GIT_AUTHOR_EMAIL: email,
      GIT_COMMITTER_NAME: name,
      GIT_COMMITTER_EMAIL: email,
    },
  });

const runMessageCheck = (message: string) => {
  const file = join(mkdtempSync(join(tmpdir(), "carbolate-msg-")), "COMMIT_EDITMSG");
  writeFileSync(file, message);
  const result = spawnSync("sh", ["scripts/check-commit-message.sh", file]);
  return { status: result.status, kept: readFileSync(file, "utf8") };
};

describe("commit identity", () => {
  it("lets an outside contributor commit under their own name", () => {
    // Act & Assert
    expect(runIdentityCheck("Ada Lovelace", "ada@example.org").status).toBe(0);
  });

  it("lets the maintainer commit under his GitHub name", () => {
    // Act & Assert
    expect(runIdentityCheck("LucasLaurens", "lucaslaurens.74@gmail.com").status).toBe(0);
  });

  it.each([
    ["LucasLaurensHeyteam", "lucas.laurens@heyteam.com"],
    ["Lucas", "lucas@heyteam.com"],
    ["Claude", "noreply@anthropic.com"],
    ["claude-bot", "bot@example.org"],
  ])("refuses the work or AI identity %s <%s>", (name, email) => {
    // Act & Assert
    expect(runIdentityCheck(name, email).status).toBe(1);
  });

  it("refuses the maintainer's address under any other name", () => {
    // Act & Assert
    expect(runIdentityCheck("Lucas Laurens", "lucaslaurens.74@gmail.com").status).toBe(1);
  });
});

describe("commit message", () => {
  it("keeps a human co-author and drops an AI one", () => {
    // Act
    const { status, kept } = runMessageCheck(
      "fix(chart): x\n\nCo-authored-by: Ada <ada@example.org>\nCo-Authored-By: Claude <noreply@anthropic.com>\n",
    );

    // Assert
    expect(status).toBe(0);
    expect(kept).toContain("Co-authored-by: Ada <ada@example.org>");
    expect(kept).not.toMatch(/claude/i);
  });

  it("refuses any other mention of an AI or of Heyteam", () => {
    // Act & Assert
    expect(runMessageCheck("feat: written with Claude\n").status).toBe(1);
    expect(runMessageCheck("chore: heyteam account\n").status).toBe(1);
  });

  it("reads CLAUDE.md and .claude/ as file names, not attribution", () => {
    // Act & Assert
    expect(runMessageCheck("docs: update CLAUDE.md and .claude/settings.json\n").status).toBe(0);
  });
});
