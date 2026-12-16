@echo off
chcp 65001 >nul
title BIRKEN WORLD NATIONS - AUTO ROLLOUT 196 COUNTRIES (GOOGLE FLOW + YUNET SCALE LOCK)
cd /d "%~dp0"
echo ============================================================================
echo  BIRKEN WORLD NATIONS - CUON CHIEU SINH DU 196 QUOC GIA x 4 NHAN VAT (784)
echo  Tu dong sinh Anh 576x1024 (YuNet Scale Lock) + Day len GitHub Public
echo ============================================================================
echo.
node scripts/generate-flow-nations.mjs --all --stage=portraits --push --sync-every=8
echo.
echo === Chuyen sang sinh cuon chieu Video 432x768 cho toan bo cac quoc gia ===
node scripts/generate-flow-nations.mjs --all --stage=videos --push --sync-every=4
pause
