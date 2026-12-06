Set-Location D:\solvenet_hackathon
$tar = 'D:\solvenet_hackathon\_downloads\rdd\train.tar.gz'
function Log($m){ ("{0}  {1}" -f (Get-Date -Format 'HH:mm:ss'), $m) | Add-Content chain_status.txt }
Log 'RESTART (fixed size check): archive complete, extracting and preparing'
& .\env\Scripts\python.exe -W ignore scripts\prepare_rdd_extra.py --tar $tar --data data *> prepare_rdd.log
if ($LASTEXITCODE -ne 0) { Log 'FAILED: prepare_rdd_extra.py (see prepare_rdd.log)'; exit 1 }
Log ('prepared: ' + ((Get-Content prepare_rdd.log | Select-String 'written:') -join ' '))
Log 'training detector v2 (150 epochs, from zero)'
& .\env\Scripts\python.exe scripts\train_pothole.py --data D:/solvenet_hackathon/pothole_v2.yaml --epochs 150 --name pothole_v2 --workers 4 *> train_detector_v2.log
Log 'training finished'
& .\env\Scripts\python.exe -W ignore scripts\model_report.py --detector-only --detector handoff\pothole_best.pt *> report_detector_v1.txt
& .\env\Scripts\python.exe -W ignore scripts\model_report.py --detector-only --detector runs\pothole_v2\weights\best.pt *> report_detector_v2.txt
Log 'reports written: report_detector_v1.txt and report_detector_v2.txt. DONE'
