!macro customInit
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_OK|MB_ICONSTOP "视频下载助手需要 Windows 10 或更新版本。"
    Abort
  ${EndIf}
!macroend

!macro customUnInit
  ${IfNot} ${isUpdated}
  ExecWait '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --uninstall-cleanup' $0
  ${If} $0 != 0
    MessageBox MB_OK|MB_ICONSTOP "网络恢复未完成，卸载已停止。请在视频下载助手中恢复分流后重试。"
    Abort
  ${EndIf}
  ${EndIf}
!macroend
