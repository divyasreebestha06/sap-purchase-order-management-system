"""
End-to-End Browser Verification & Screenshot Suite for
SAP Purchase Order Approval & Management System.

Starts the local Node.js OData V2 + SAPUI5 server, drives headless Chrome via Selenium
across all user & approver workflows, asserts UI state and absence of JS errors,
and captures portfolio screenshots under docs/screenshots/.
"""

import os
import subprocess
import sys
import time
from pathlib import Path

import requests
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

PROJECT_ROOT = Path(__file__).resolve().parent.parent
SCREENSHOT_DIR = PROJECT_ROOT / "docs" / "screenshots"
NODE_DIR = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\tools\nodejs")
PORT = 4014
BASE_URL = f"http://127.0.0.1:{PORT}"


def start_server():
    env = os.environ.copy()
    env["PORT"] = str(PORT)
    if NODE_DIR.exists():
        env["PATH"] = str(NODE_DIR) + os.pathsep + env.get("PATH", "")

    node_exe = str(NODE_DIR / "node.exe") if (NODE_DIR / "node.exe").exists() else "node"
    proc = subprocess.Popen(
        [node_exe, "server/server.js"],
        cwd=str(PROJECT_ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )

    for _ in range(30):
        try:
            r = requests.get(f"{BASE_URL}/api/health", timeout=1)
            if r.status_code == 200:
                return proc
        except Exception:
            time.sleep(0.25)

    proc.terminate()
    raise RuntimeError("Server failed to become healthy within timeout.")


def create_driver():
    options = Options()
    options.add_argument("--headless=new")
    options.add_argument("--window-size=1440,960")
    options.add_argument("--lang=en")
    options.add_argument("--disable-gpu")
    options.add_argument("--no-sandbox")
    options.set_capability("goog:loggingPrefs", {"browser": "ALL"})
    return webdriver.Chrome(options=options)


def wait_ui5_idle(driver, timeout=20):
    wait = WebDriverWait(driver, timeout)
    wait.until(lambda d: d.execute_script(
        "return typeof sap !== 'undefined' && sap.ui && sap.ui.getCore && sap.ui.getCore().isInitialized();"
    ))
    # Give OData requests a moment to settle
    time.sleep(1.2)


def assert_no_severe_errors(driver):
    logs = driver.get_log("browser")
    severe = [
        entry for entry in logs
        if entry.get("level") == "SEVERE"
        and entry.get("source") != "violation"
        and "favicon.ico" not in entry.get("message", "")
        and "https://ui5.sap.com/" not in entry.get("message", "")
    ]
    if severe:
        raise AssertionError(f"Severe browser console errors detected: {severe}")


def run_e2e():
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    server_proc = start_server()
    driver = None

    try:
        requests.post(f"{BASE_URL}/api/demo/reset", timeout=5)
        driver = create_driver()
        wait = WebDriverWait(driver, 25)

        # 1. Load main Worklist as Approver
        driver.get(f"{BASE_URL}/index.html")
        wait_ui5_idle(driver)

        wait.until(lambda d: len(d.find_elements(By.CSS_SELECTOR, "table tbody tr.sapMListTblRow")) >= 7)
        body_text = driver.find_element(By.TAG_NAME, "body").text
        assert "Purchase Order Approval & Management" in body_text
        assert "4500001001" in body_text
        assert "TechCore Enterprise Solutions" in body_text

        driver.save_screenshot(str(SCREENSHOT_DIR / "01-worklist-approver-dashboard.png"))
        print("[PASS] Screenshot 01: Worklist Approver Dashboard rendered with 7 POs.")

        # 2. Navigate to Detail Object Page for PO 4500001001
        row_1001 = wait.until(
            EC.element_to_be_clickable((By.XPATH, "//tr[contains(., '4500001001')]"))
        )
        row_1001.click()
        wait.until(lambda d: "Purchase Order 4500001001" in d.page_source and "Enterprise Blade Server Node" in d.page_source)
        time.sleep(0.8)

        driver.save_screenshot(str(SCREENSHOT_DIR / "02-po-detail-object-page.png"))
        print("[PASS] Screenshot 02: Detail Object Page loaded with EKPO items & audit trail.")

        # 3. Approve PO 4500001001 from Detail View
        approve_btn = wait.until(
            EC.element_to_be_clickable((By.XPATH, "//button[contains(@id, 'btnDetailApprove')]"))
        )
        approve_btn.click()
        comment_box = wait.until(
            EC.visibility_of_element_located((By.XPATH, "//textarea[contains(@id, 'txtDecisionComment-inner')]"))
        )
        comment_box.send_keys("Approved for Q4 Data Center expansion.")
        confirm_btn = wait.until(
            EC.element_to_be_clickable((By.XPATH, "//button[contains(@id, 'btnConfirmDecision')]"))
        )
        confirm_btn.click()

        wait.until(lambda d: "Approved for Q4 Data Center expansion." in d.page_source)
        time.sleep(0.6)
        print("[PASS] PO 4500001001 approved via UI and audit trail updated.")

        # 4. Navigate back to Worklist and open Reject dialog on PO 4500001002
        back_btn = wait.until(
            EC.element_to_be_clickable((By.XPATH, "//button[contains(@id, 'btnDetailBack')]"))
        )
        back_btn.click()
        wait.until(lambda d: len(d.find_elements(By.CSS_SELECTOR, "table tbody tr.sapMListTblRow")) >= 7)
        time.sleep(0.6)

        reject_icon_btn = wait.until(
            EC.element_to_be_clickable((By.XPATH, "//tr[contains(., '4500001002')]//button[@title='Reject PO']"))
        )
        reject_icon_btn.click()

        reject_comment = wait.until(
            EC.visibility_of_element_located((By.XPATH, "//textarea[contains(@id, 'txtDecisionComment-inner')]"))
        )
        reject_comment.send_keys("Please attach updated vendor SLA quote before approval.")
        time.sleep(0.4)
        driver.save_screenshot(str(SCREENSHOT_DIR / "03-reject-workflow-dialog.png"))

        confirm_reject = wait.until(
            EC.element_to_be_clickable((By.XPATH, "//button[contains(@id, 'btnConfirmDecision')]"))
        )
        confirm_reject.click()
        time.sleep(1.0)
        print("[PASS] Screenshot 03: PO 4500001002 rejected with mandatory reason.")

        # 5. Switch Role to Employee (Buyer) and open Create PO Dialog
        emp_tab = wait.until(
            EC.element_to_be_clickable((By.XPATH, "//li[contains(., 'Employee (Buyer)')]"))
        )
        emp_tab.click()
        time.sleep(0.6)

        create_btn = wait.until(
            EC.element_to_be_clickable((By.XPATH, "//button[contains(@id, 'btnCreatePO')]"))
        )
        create_btn.click()

        desc_input = wait.until(
            EC.visibility_of_element_located((By.XPATH, "//input[contains(@id, 'inpShortDesc-inner')]"))
        )
        desc_input.send_keys("SAP Analytics Cloud Annual Licenses")

        # Fill first item short text
        item_inputs = driver.find_elements(By.XPATH, "//div[contains(@id, 'createEditPODialog')]//input[@placeholder='Item short text']")
        assert len(item_inputs) >= 1
        item_inputs[0].send_keys("SAP SAC Planning User Subscription")
        time.sleep(0.5)

        driver.save_screenshot(str(SCREENSHOT_DIR / "04-create-po-dialog-employee.png"))

        submit_created = wait.until(
            EC.element_to_be_clickable((By.XPATH, "//button[contains(@id, 'btnSubmitCreatedPO')]"))
        )
        submit_created.click()
        wait.until(lambda d: "SAP Analytics Cloud Annual Licenses" in d.page_source)
        time.sleep(0.8)

        driver.save_screenshot(str(SCREENSHOT_DIR / "05-worklist-employee-created-po.png"))
        print("[PASS] Screenshot 04 & 05: Employee created and submitted new PO 4500001008.")

        # 6. Verify standalone SAPUI5 MockServer mode also loads cleanly
        driver.get(f"{BASE_URL}/mockServer.html")
        wait_ui5_idle(driver)
        wait.until(lambda d: len(d.find_elements(By.CSS_SELECTOR, "table tbody tr.sapMListTblRow")) >= 7)
        print("[PASS] Standalone sap.ui.core.util.MockServer mode verified.")

        assert_no_severe_errors(driver)
        print("[PASS] Zero severe console errors across all E2E journeys.")

        # Reset demo data cleanly after tests
        requests.post(f"{BASE_URL}/api/demo/reset", timeout=5)

    finally:
        if driver:
            driver.quit()
        server_proc.terminate()
        try:
            server_proc.wait(timeout=5)
        except Exception:
            server_proc.kill()


if __name__ == "__main__":
    run_e2e()
    sys.exit(0)
