; Animacja spawacza na stronie instalowania (wspólna dla pełnej wersji i demo)
[Files]
Source: "anim\spaw*.bmp"; Flags: dontcopy

[Code]
var
  Anim: TBitmapImage;
  LastFrame: Integer;

procedure InitializeWizard;
var
  i, minTop: Integer;
begin
  for i := 0 to 11 do
    ExtractTemporaryFile('spaw' + IntToStr(i) + '.bmp');
  Anim := TBitmapImage.Create(WizardForm);
  Anim.Parent := WizardForm.InstallingPage;
  Anim.Stretch := True;
  Anim.Left := 0;
  Anim.Width := WizardForm.InstallingPage.ClientWidth;
  Anim.Height := Anim.Width * 200 div 640;
  minTop := WizardForm.ProgressGauge.Top + WizardForm.ProgressGauge.Height + ScaleY(16);
  Anim.Top := WizardForm.InstallingPage.ClientHeight - Anim.Height;
  if Anim.Top < minTop then
  begin
    Anim.Top := minTop;
    Anim.Height := WizardForm.InstallingPage.ClientHeight - minTop;
    Anim.Width := Anim.Height * 640 div 200;
    Anim.Left := (WizardForm.InstallingPage.ClientWidth - Anim.Width) div 2;
  end;
  Anim.Bitmap.LoadFromFile(ExpandConstant('{tmp}\spaw0.bmp'));
  LastFrame := 0;
end;

procedure CurInstallProgressChanged(CurProgress, MaxProgress: Integer);
var
  f: Integer;
begin
  if MaxProgress > 0 then f := CurProgress * 11 div MaxProgress else f := 0;
  if f > 11 then f := 11;
  if f <> LastFrame then
  begin
    LastFrame := f;
    Anim.Bitmap.LoadFromFile(ExpandConstant('{tmp}\spaw' + IntToStr(f) + '.bmp'));
  end;
end;
