from pathlib import Path

from playwright.sync_api import sync_playwright


def main() -> None:
    errors: list[str] = []
    artifact = Path("artifacts/browser-smoke.png")
    artifact.parent.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 360, "height": 800})
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on(
            "console",
            lambda message: errors.append(message.text) if message.type == "error" else None,
        )
        page.goto("http://127.0.0.1:3000/login")
        page.get_by_label("Email").fill("learner@aura.local")
        page.get_by_label("Password").fill("AuraDemo!2026")
        page.get_by_role("button", name="Sign in").click()
        page.wait_for_url("**/dashboard")
        page.get_by_role("heading", name="Good to see you, Maya").wait_for()
        page.screenshot(path=str(artifact), full_page=True)
        browser.close()

    unexpected = [error for error in errors if "401 (Unauthorized)" not in error]
    if unexpected:
        raise RuntimeError(f"Browser console errors: {unexpected}")
    print(f"Mobile learner dashboard verified; screenshot: {artifact}")


if __name__ == "__main__":
    main()
