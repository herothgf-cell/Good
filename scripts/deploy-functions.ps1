# Good 서버 함수(Supabase Edge Functions) 배포 스크립트
#
# 하는 일
#   1. GitHub에서 최신 코드를 받아(git fetch) 임시 폴더에 정확한 커밋을 꺼냅니다.
#      그래서 D:\Git\Good 에 작업 중인 파일이 있어도 배포에 섞이지 않습니다.
#   2. 배포할 커밋을 보여주고 확인(Y)을 받습니다.
#   3. family-action, learning-coach, learning-realtime 을 배포합니다.
#   4. 배포된 버전 목록을 보여주고, 안전 점검(tests/cloud-smoke.mjs)을 돌립니다.
#   5. 임시 폴더를 지웁니다.
#
# 쓰는 법
#   deploy-functions.cmd 를 더블클릭 (기본: dev 브랜치)
#   또는 PowerShell 에서:
#     .\scripts\deploy-functions.ps1                 # origin/dev 배포
#     .\scripts\deploy-functions.ps1 -Branch main    # origin/main 배포
#     .\scripts\deploy-functions.ps1 -Functions learning-coach   # 함수 하나만
#     .\scripts\deploy-functions.ps1 -Yes            # 확인 질문 없이
#     .\scripts\deploy-functions.ps1 -SkipSmoke      # 안전 점검 생략

param(
  [string]$Branch = 'dev',
  [string[]]$Functions = @('family-action', 'learning-coach', 'learning-realtime'),
  [string]$ProjectRef = 'oqygpsltwyvwdfiyhzdw',
  [switch]$Yes,
  [switch]$SkipSmoke
)

# Native commands (git, npx) report progress on stderr; keep going and check $LASTEXITCODE instead.
$ErrorActionPreference = 'Continue'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}

function Step($text) { Write-Host ''; Write-Host "==> $text" -ForegroundColor Cyan }
function Ok($text) { Write-Host "    [OK] $text" -ForegroundColor Green }
function Warn($text) { Write-Host "    [주의] $text" -ForegroundColor Yellow }
function Fail($text, $hint) {
  Write-Host ''
  Write-Host "[실패] $text" -ForegroundColor Red
  if ($hint) { Write-Host "       $hint" -ForegroundColor Yellow }
  throw 'deploy-failed'
}

$repo = Split-Path -Parent $PSScriptRoot
$worktree = $null
$exitCode = 0

try {
  Write-Host 'Good 서버 함수 배포' -ForegroundColor White
  Write-Host "  프로젝트: $ProjectRef (실제 서비스, main/dev 사이트가 함께 씀)"
  Write-Host "  브랜치:   origin/$Branch"
  Write-Host "  함수:     $($Functions -join ', ')"

  Step '필요한 프로그램 확인'
  foreach ($tool in @('git', 'node', 'npx')) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
      Fail "$tool 을(를) 찾을 수 없습니다." 'Git 과 Node.js LTS 가 설치되어 있는지 확인하세요.'
    }
  }
  Ok 'git, node, npx 있음'

  Step "GitHub에서 최신 코드 받기 (origin/$Branch)"
  git -C $repo fetch origin $Branch
  if ($LASTEXITCODE -ne 0) { Fail 'git fetch 가 실패했습니다.' '인터넷 연결과 브랜치 이름을 확인하세요.' }
  $commit = (git -C $repo rev-parse "origin/$Branch").Trim()
  $summary = (git -C $repo log -1 --format='%h %s (%cr)' "origin/$Branch").Trim()
  Ok "배포할 커밋: $summary"

  $localDirty = git -C $repo status --porcelain
  if ($localDirty) {
    Warn 'D:\Git\Good 에 저장 안 된 변경이 있지만, 배포에는 들어가지 않습니다 (GitHub에 올라간 코드만 배포).'
  }

  if (-not $Yes) {
    Write-Host ''
    $answer = Read-Host '이 커밋을 실제 서버에 배포할까요? (Y/N)'
    if ($answer -notmatch '^(y|yes|ㅛ)$') {
      Write-Host '배포를 취소했습니다.' -ForegroundColor Yellow
      return
    }
  }

  Step '임시 폴더에 코드 꺼내기'
  $worktree = Join-Path ([System.IO.Path]::GetTempPath()) ("good-deploy-" + $commit.Substring(0, 7) + '-' + (Get-Date -Format 'HHmmss'))
  git -C $repo worktree add --detach $worktree $commit | Out-Null
  if ($LASTEXITCODE -ne 0) { Fail '임시 폴더를 만들지 못했습니다.' }
  Ok $worktree

  Step '서버 함수 배포 (1~3분 걸릴 수 있어요)'
  Push-Location $worktree
  try {
    npx --yes supabase functions deploy @Functions --project-ref $ProjectRef
    $deployCode = $LASTEXITCODE
  } finally { Pop-Location }
  if ($deployCode -ne 0) {
    Fail "배포 명령이 실패했습니다 (코드 $deployCode)." '로그인 문제라면 PowerShell 에서 "npx supabase login" 을 한 번 실행한 뒤 다시 해 보세요.'
  }
  Ok '배포 명령 완료'

  Step '서버에 올라간 함수 버전 확인'
  Push-Location $worktree
  try { npx --yes supabase functions list --project-ref $ProjectRef } finally { Pop-Location }
  if ($LASTEXITCODE -ne 0) { Warn '버전 목록을 읽지 못했습니다. 배포 자체는 끝났을 수 있습니다.' }

  if (-not $SkipSmoke) {
    Step '안전 점검 (로그인 없이 읽기만 하는 검사)'
    Push-Location $worktree
    try { node tests/cloud-smoke.mjs; $smokeCode = $LASTEXITCODE } finally { Pop-Location }
    if ($smokeCode -ne 0) {
      Fail '안전 점검에서 실패한 항목이 있습니다.' '위의 FAIL 줄을 복사해서 Claude 에게 보여 주세요.'
    }
    Ok '안전 점검 통과'
  }

  Write-Host ''
  Write-Host "배포 완료: $summary" -ForegroundColor Green
  Write-Host '위 버전 목록(VERSION 칸)을 Claude 에게 알려 주면 기록해 둡니다.'
}
catch {
  if ($_.Exception.Message -ne 'deploy-failed') {
    Write-Host ''
    Write-Host "[실패] 예상하지 못한 오류: $($_.Exception.Message)" -ForegroundColor Red
  }
  $exitCode = 1
}
finally {
  if ($worktree -and (Test-Path $worktree)) {
    git -C $repo worktree remove --force $worktree 2>$null | Out-Null
    if (Test-Path $worktree) { Remove-Item -Recurse -Force $worktree -ErrorAction SilentlyContinue }
    git -C $repo worktree prune 2>$null | Out-Null
  }
}

exit $exitCode
