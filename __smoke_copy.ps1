$ErrorActionPreference = 'Stop'
$B = 'http://localhost:3001/api'
$H = @{ 'Content-Type' = 'application/json' }
function Post($url, $body) { Invoke-RestMethod -Uri "$B$url" -Method Post -Headers $H -Body ($body | ConvertTo-Json -Depth 10) }
function Get2($url) { Invoke-RestMethod -Uri "$B$url" -Method Get }
function Line($t) { Write-Host "`n===== $t =====" -ForegroundColor Cyan }

Line '1. Copy DB_HOST (plain) to NEW env "production" (no conflict => auto-create env + copied)'
$r = Post '/projects/proj_3eaec566/envs/development/DB_HOST/copy' @{ targetProjectId='proj_3eaec566'; targetEnvName='production' }
$r | ConvertTo-Json -Depth 6

Line '2. Copy DB_HOST to production AGAIN (no strategy => conflict)'
$r = Post '/projects/proj_3eaec566/envs/development/DB_HOST/copy' @{ targetProjectId='proj_3eaec566'; targetEnvName='production' }
$r | ConvertTo-Json -Depth 6

Line '3. Copy DB_HOST to production with strategy=skip'
$r = Post '/projects/proj_3eaec566/envs/development/DB_HOST/copy' @{ targetProjectId='proj_3eaec566'; targetEnvName='production'; strategy='skip' }
$r | ConvertTo-Json -Depth 6

Line '4. Copy DB_HOST to production with strategy=overwrite'
$r = Post '/projects/proj_3eaec566/envs/development/DB_HOST/copy' @{ targetProjectId='proj_3eaec566'; targetEnvName='production'; strategy='overwrite' }
$r | ConvertTo-Json -Depth 6

Line '5. Copy DB_HOST to production with strategy=rename + newKey=DB_HOST_BAK'
$r = Post '/projects/proj_3eaec566/envs/development/DB_HOST/copy' @{ targetProjectId='proj_3eaec566'; targetEnvName='production'; strategy='rename'; newKey='DB_HOST_BAK' }
$r | ConvertTo-Json -Depth 6

Line '6. Copy DB_HOST to production with strategy=rename but newKey=DB_HOST_BAK (already exists => rename_key_exists)'
$r = Post '/projects/proj_3eaec566/envs/development/DB_HOST/copy' @{ targetProjectId='proj_3eaec566'; targetEnvName='production'; strategy='rename'; newKey='DB_HOST_BAK' }
$r | ConvertTo-Json -Depth 6

Line '7. Copy ENCRYPTED DB_PASSWORD to production (fresh key => copied, verify iv/tag preserved)'
$r = Post '/projects/proj_3eaec566/envs/development/DB_PASSWORD/copy' @{ targetProjectId='proj_3eaec566'; targetEnvName='production' }
$r | ConvertTo-Json -Depth 6

Line '8. Cross-project: create project B, copy DB_HOST into it (new env staging)'
$np = Post '/projects' @{ name='Target Project B'; description='cross-project copy test' }
$npId = $np.data.id
Write-Host "Created project B id=$npId"
$r = Post '/projects/proj_3eaec566/envs/development/DB_HOST/copy' @{ targetProjectId=$npId; targetEnvName='staging' }
$r | ConvertTo-Json -Depth 6

Line '9. Copy ENCRYPTED DB_PASSWORD cross-project into B/staging'
$r = Post '/projects/proj_3eaec566/envs/development/DB_PASSWORD/copy' @{ targetProjectId=$npId; targetEnvName='staging' }
$r | ConvertTo-Json -Depth 6

Line '10. Verify: read production configs of source project'
$cfgs = Get2 '/projects/proj_3eaec566/envs/production'
$cfgs.data | ConvertTo-Json -Depth 6

Line '11. Verify: read staging configs of target project B'
$cfgs = Get2 "/projects/$npId/envs/staging"
$cfgs.data | ConvertTo-Json -Depth 6

Line '12. Verify decryption of copied encrypted config still works (pull endpoint)'
$pull = Get2 "/pull?project=proj_3eaec566&env=production"
$pull | ConvertTo-Json -Depth 6

Write-Host "`nALL TESTS DONE" -ForegroundColor Green
