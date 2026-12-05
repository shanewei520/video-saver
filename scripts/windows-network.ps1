$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$request = [Console]::In.ReadToEnd() | ConvertFrom-Json
# WinINet's per-connection API updates the active settings and notifies clients.
# Registry-only writes do not reliably update the current session.
Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
public static class VideoSaverInternet {
  [StructLayout(LayoutKind.Sequential)] struct Option { public uint Kind; public IntPtr Value; }
  [StructLayout(LayoutKind.Sequential)] struct Options {
    public uint Size; public IntPtr Connection; public uint Count; public uint Error; public IntPtr Items;
  }
  [DllImport("wininet.dll", CharSet=CharSet.Unicode, SetLastError=true)]
  static extern bool InternetQueryOption(IntPtr h, uint option, ref Options list, ref uint size);
  [DllImport("wininet.dll", CharSet=CharSet.Unicode, SetLastError=true)]
  static extern bool InternetSetOption(IntPtr h, uint option, ref Options list, uint size);
  [DllImport("wininet.dll", EntryPoint="InternetSetOptionW", SetLastError=true)]
  static extern bool Notify(IntPtr h, uint option, IntPtr buffer, uint size);
  [DllImport("kernel32.dll")] static extern IntPtr GlobalFree(IntPtr p);
  public static object[] Read() {
    int stride=Marshal.SizeOf(typeof(Option)); var block=Marshal.AllocHGlobal(stride*4);
    var list=new Options { Size=(uint)Marshal.SizeOf(typeof(Options)), Count=4, Items=block };
    try {
      for(int i=0;i<4;i++) Marshal.StructureToPtr(new Option {Kind=(uint)(i+1)},IntPtr.Add(block,i*stride),false);
      uint size=list.Size;
      if(!InternetQueryOption(IntPtr.Zero,75,ref list,ref size)) throw new Win32Exception(Marshal.GetLastWin32Error());
      var result=new object[4];
      for(int i=0;i<4;i++) {
        var item=(Option)Marshal.PtrToStructure(IntPtr.Add(block,i*stride),typeof(Option));
        result[i]=i==0 ? (object)item.Value.ToInt32() : (Marshal.PtrToStringUni(item.Value)??"");
        if(i>0 && item.Value!=IntPtr.Zero) GlobalFree(item.Value);
      }
      return result;
    } finally { Marshal.FreeHGlobal(block); }
  }
  public static void Write(int flags,string server,string bypass,string pac) {
    int stride=Marshal.SizeOf(typeof(Option)); var block=Marshal.AllocHGlobal(stride*4);
    var values=new IntPtr[] {new IntPtr(flags), Marshal.StringToHGlobalUni(server), Marshal.StringToHGlobalUni(bypass), Marshal.StringToHGlobalUni(pac)};
    var list=new Options { Size=(uint)Marshal.SizeOf(typeof(Options)), Count=4, Items=block };
    try {
      for(int i=0;i<4;i++) Marshal.StructureToPtr(new Option {Kind=(uint)(i+1),Value=values[i]},IntPtr.Add(block,i*stride),false);
      if(!InternetSetOption(IntPtr.Zero,75,ref list,list.Size)) throw new Win32Exception(Marshal.GetLastWin32Error());
      if(!Notify(IntPtr.Zero,39,IntPtr.Zero,0) || !Notify(IntPtr.Zero,37,IntPtr.Zero,0)) throw new Win32Exception(Marshal.GetLastWin32Error());
    } finally { for(int i=1;i<4;i++) Marshal.FreeHGlobal(values[i]); Marshal.FreeHGlobal(block); }
  }
}
'@
if ($request.action -eq 'write') {
  $state = $request.state
  [VideoSaverInternet]::Write([int]$state.flags, [string]$state.server, [string]$state.bypass, [string]$state.pac)
}
$values = [VideoSaverInternet]::Read()
@{flags=$values[0]; server=$values[1]; bypass=$values[2]; pac=$values[3]} | ConvertTo-Json -Compress
