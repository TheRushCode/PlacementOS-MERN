import { expect, test, type Page } from "@playwright/test";

async function loginAs(page: Page, email: string, password = "Password123!") {
  await page.goto("/login");
  await page.getByPlaceholder("you@college.edu").fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

async function logout(page: Page) {
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login/);
}

test.describe("PlacementOS-MERN E2E Suite", () => {
  test("Auth, invalid credentials, theme persistence, protected redirect, and logout", async ({
    page,
  }) => {
    // Protected route redirects to /login when unauthenticated
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);

    // Invalid credentials show error alert
    await page.getByPlaceholder("you@college.edu").fill("officer@alpha.edu");
    await page.locator('input[type="password"]').fill("WrongPassword1!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toContainText("Invalid email or password");

    // Valid login
    await loginAs(page, "officer@alpha.edu");

    // Toggle theme dark -> light and verify persistence across reload
    const html = page.locator("html");
    await expect(html).toHaveClass(/dark/);
    await page.getByRole("button", { name: "Toggle theme" }).click();
    await expect(html).not.toHaveClass(/dark/);
    await page.reload();
    await expect(html).not.toHaveClass(/dark/);

    // Logout
    await logout(page);
  });

  test("RBAC prevents STUDENT from accessing staff/admin routes", async ({
    page,
  }) => {
    await loginAs(page, "meera@alpha.edu");

    await page.goto("/candidates");
    await expect(page.getByText("403 Forbidden")).toBeVisible();

    await page.goto("/colleges");
    await expect(page.getByText("403 Forbidden")).toBeVisible();
  });

  test("Full placement lifecycle: Publish Job -> Eligibility Guard -> Apply -> Shortlist -> Interview -> Offer -> Accept -> Join -> CSV Report", async ({
    page,
  }) => {
    const jobTitle = `Cloud Platform Engineer ${Date.now()}`;

    // 1. Placement Officer creates & publishes a job
    await loginAs(page, "officer@alpha.edu");
    await page.getByRole("link", { name: "Jobs", exact: true }).click();
    await page.getByRole("button", { name: "Create Job" }).click();

    await page.getByPlaceholder("Job Title").fill(jobTitle);
    await page.locator("select").nth(1).selectOption({ index: 1 }); // First active company
    await page.getByRole("button", { name: "Create Draft" }).click();

    const jobRow = page.locator("tr", { hasText: jobTitle });
    await expect(jobRow).toBeVisible();
    await jobRow.getByRole("button", { name: "Publish" }).click();
    await expect(jobRow).toContainText("PUBLISHED");
    await logout(page);

    // 2. Ineligible Student sees INELIGIBLE and cannot apply
    await loginAs(page, "rohan@alpha.edu");
    await page.getByRole("link", { name: "Jobs", exact: true }).click();
    const rohanCard = page.locator("div.aurora-glass", { hasText: jobTitle }).first();
    await expect(rohanCard).toContainText("INELIGIBLE");
    await expect(rohanCard.getByRole("button", { name: "Apply Now" })).toBeDisabled();
    await rohanCard.getByRole("button", { name: "12-Point Breakdown" }).click();
    await expect(page.getByText("Failed Rules")).toBeVisible();
    await page.getByRole("button", { name: "Close modal" }).click();
    await logout(page);

    // 3. Eligible Student sees ELIGIBLE and applies
    await loginAs(page, "meera@alpha.edu");
    await page.getByRole("link", { name: "Jobs", exact: true }).click();
    const meeraCard = page.locator("div.aurora-glass", { hasText: jobTitle }).first();
    await expect(meeraCard).toContainText("ELIGIBLE");
    await meeraCard.getByRole("button", { name: "Apply Now" }).click();
    await expect(meeraCard).toContainText("APPLIED");
    await logout(page);

    // 4. Officer shortlists, schedules & passes interview, and issues offer
    await loginAs(page, "officer@alpha.edu");
    await page.getByRole("link", { name: "Applications" }).click();
    const appRow = page.locator("tr", { hasText: jobTitle }).first();
    await appRow.getByRole("button", { name: "Shortlist" }).click();
    await expect(appRow).toContainText("SHORTLISTED");

    await page.getByRole("link", { name: "Interviews" }).click();
    await page.getByRole("button", { name: "Schedule Interview" }).click();
    const appSelect = page.locator("form select").first();
    const matchingAppOption = await appSelect
      .locator("option", { hasText: jobTitle })
      .first()
      .getAttribute("value");
    await appSelect.selectOption(matchingAppOption!);
    await page.getByRole("button", { name: "Schedule", exact: true }).click();

    const ivRow = page.locator("tr", { hasText: jobTitle }).first();
    await expect(ivRow).toBeVisible();
    await ivRow.getByRole("button", { name: "Submit Feedback" }).click();
    await page.getByRole("button", { name: "Save Evaluation" }).click();
    await expect(ivRow).toContainText("PASSED");

    await page.getByRole("link", { name: "Offers" }).click();
    await page.getByRole("button", { name: "Issue Offer" }).click();
    const offerAppSelect = page.locator("form select").first();
    const offerOption = await offerAppSelect
      .locator("option", { hasText: jobTitle })
      .first()
      .getAttribute("value");
    await offerAppSelect.selectOption(offerOption!);
    await page.getByPlaceholder("Role Title (optional)").fill(jobTitle);
    await page.getByRole("button", { name: "Issue Offer" }).last().click();
    await expect(page.locator("tr", { hasText: jobTitle }).first()).toContainText("ISSUED");
    await logout(page);

    // 5. Student accepts offer
    await loginAs(page, "meera@alpha.edu");
    await page.getByRole("link", { name: "Offers" }).click();
    const studentOfferRow = page.locator("tr", { hasText: jobTitle }).first();
    await studentOfferRow.getByRole("button", { name: "Accept" }).click();
    await expect(studentOfferRow).toContainText("ACCEPTED");
    await logout(page);

    // 6. Officer confirms joining and downloads CSV report
    await loginAs(page, "officer@alpha.edu");
    await page.getByRole("link", { name: "Offers" }).click();
    const officerOfferRow = page.locator("tr", { hasText: jobTitle }).first();
    await officerOfferRow.getByRole("button", { name: "Confirm Joined" }).click();
    await expect(officerOfferRow).toContainText("JOINED");

    await page.getByRole("link", { name: "Reports" }).click();
    await expect(page.getByText("Placement Reports & Exports")).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download CSV" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain(".csv");
  });
});
