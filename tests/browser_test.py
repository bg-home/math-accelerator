from playwright.sync_api import sync_playwright
import json
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path="/usr/bin/chromium",headless=True,args=["--no-sandbox"])
    ctx=browser.new_context(viewport={"width":834,"height":1194},is_mobile=True,has_touch=True)
    page=ctx.new_page()
    errors=[];reports=[]
    page.on("pageerror", lambda err: errors.append(str(err)))
    def report(route):
        reports.append(route.request.post_data_json)
        route.fulfill(status=200,content_type="application/json",body='{"success":true}')
    page.route("**/api/send-report",report)
    seed={"settings":{"studentName":"Test Learner","autoEmail":True},"mastery":{"addition":88},"history":[{"date":"2026-11-01T10:00:00Z","mode":"practice","total":25,"correct":21,"firstAttempt":21,"seconds":60,"answers":[]}],"currentMode":"practice"}
    page.add_init_script("if(!localStorage.getItem('mathAcceleratorStateV3')) localStorage.setItem('mathAcceleratorStateV3',"+json.dumps(json.dumps(seed))+")")
    page.goto("http://127.0.0.1:8765")
    assert page.locator("#academicView").is_visible()
    before=page.evaluate("localStorage.getItem('mathAcceleratorStateV3')")
    page.locator("#academicReadingBtn").click()
    page.locator("#readingPractice").click()
    for i in range(25):
        page.locator("#readingQuizView input[type=radio]").first.check()
        page.locator("#readingCheck").click()
        if page.locator("#readingNext").is_visible(): page.locator("#readingNext").click()
    page.locator("#readingResultsView").wait_for(state="visible")
    assert "25" in page.locator("#readingResultsView").inner_text()
    page.wait_for_function("document.getElementById('readingEmailStatus').textContent==='Parent report sent.'")
    assert reports[-1]["subject"]=="reading" and reports[-1]["session"]["total"]==25
    assert page.evaluate("localStorage.getItem('mathAcceleratorStateV3')")==before
    assert page.evaluate("JSON.parse(localStorage.getItem('readingAcceleratorStateV1')).history.length")==1
    page.locator("#readingDone").click()
    page.locator("#readingMap").click()
    for i in range(43):
        page.locator("#readingQuizView input[type=radio]").first.check()
        page.locator("#readingCheck").click()
        assert not page.locator(".reading-answer-feedback").is_visible()
    page.locator("#readingResultsView").wait_for(state="visible")
    assert reports[-1]["session"]["total"]==43
    page.locator("#readingDone").click()
    page.locator("#readingTargetSkill").select_option("RI.3.7")
    page.locator("#readingTargetBtn").click()
    for i in range(12):
        page.locator("#readingQuizView input[type=radio]").first.check()
        page.locator("#readingCheck").click()
        if page.locator("#readingNext").is_visible(): page.locator("#readingNext").click()
    page.locator("#readingResultsView").wait_for(state="visible")
    page.locator("#readingDone").click()
    page.locator("#readingParentBtn").click()
    assert page.locator("#dashSessions").inner_text()=="1"
    assert "Reading mastery by standard" in page.locator("#readingParentPanel").inner_text()
    assert page.locator("[data-reading-review]").count()==3
    page.locator("#parentBackBtn").click()
    page.locator("#academicMathBtn").click()
    assert "21/25" in page.locator("#recentSummary").inner_text()
    page.locator("#startBtn").click()
    for i in range(25):
        q=page.evaluate("session.currentQuestion")
        if q["type"]=="choice":
            page.locator('#answerArea input[type=radio]').first.check()
        else: page.locator("#numericAnswer").fill(str(q["answer"]))
        page.locator("#checkBtn").click()
        page.locator("#nextBtn").click()
    page.locator("#resultsView").wait_for(state="visible")
    assert reports[-1]["session"]["total"]==25 and not reports[-1].get("subject")
    assert page.evaluate("JSON.parse(localStorage.getItem('mathAcceleratorStateV3')).history.length")==2
    page.locator("#doneBtn").click()
    page.locator("#mathAcademicBack").click()
    page.screenshot(path="/tmp/academic-home.png")
    page.locator("#academicReadingBtn").click()
    page.locator("#readingPractice").click()
    page.screenshot(path="/tmp/academic-reading.png")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.set_viewport_size({"width":390,"height":844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.screenshot(path="/tmp/academic-mobile.png")
    assert not errors, errors
    print("PASS: iPad-sized reading practice 25, simulation 43, target 12, no simulation feedback, mocked reading/math email reports, unified dashboard, legacy math state untouched by reading, math practice completion, persistence, phone overflow, no page errors.")
    browser.close()
