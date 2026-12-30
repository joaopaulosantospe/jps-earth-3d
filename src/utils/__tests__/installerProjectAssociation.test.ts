import { describe, expect, it } from 'vitest';
import installerScript from '../../../installer/jps-earth-3d.iss?raw';
import projectIconRaw from '../../../src-tauri/icons/jpsproj.ico?raw';
import appIconRaw from '../../../src-tauri/icons/icon.ico?raw';

describe('Associação do arquivo de projeto .jpsproj no instalador', () => {
  it('registra a extensão exclusiva .jpsproj com o ProgID do aplicativo', () => {
    expect(installerScript).toContain(
      'Subkey: "Software\\Classes\\.jpsproj"; ValueType: string; ValueName: ""; ValueData: "JpsEarth3D.jpsproj"'
    );
    expect(installerScript).toContain('"application/x-jps-earth-3d-project"');
    expect(installerScript).toContain('"PerceivedType"; ValueData: "document"');
  });

  it('descreve o tipo como Projeto JPS EARTH 3D e abre pelo executável do app', () => {
    expect(installerScript).toContain('"Projeto JPS EARTH 3D"');
    expect(installerScript).toContain(
      'Subkey: "Software\\Classes\\JpsEarth3D.jpsproj\\shell\\open\\command"'
    );
    expect(installerScript).toContain('"""{app}\\{#MyAppExeName}"" ""%1"""');
  });

  it('instala e registra um ícone de documento próprio, diferente do ícone do app', () => {
    // O .ico do projeto é copiado para a pasta de ícones do app...
    expect(installerScript).toContain(
      'Source: "..\\src-tauri\\icons\\jpsproj.ico"; DestDir: "{app}\\icons"'
    );
    // ...e usado como DefaultIcon do tipo de arquivo (não o executável/ícone do app).
    expect(installerScript).toContain(
      'Subkey: "Software\\Classes\\JpsEarth3D.jpsproj\\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\\icons\\jpsproj.ico,0"'
    );
    expect(installerScript).not.toMatch(
      /JpsEarth3D\.jpsproj\\DefaultIcon[^\n]*MyAppExeName/
    );

    // Cabeçalho ICO válido (reservado=0, tipo=1) e conteúdo diferente do ícone do app.
    expect(projectIconRaw.charCodeAt(0)).toBe(0);
    expect(projectIconRaw.charCodeAt(1)).toBe(0);
    expect(projectIconRaw.charCodeAt(2)).toBe(1);
    expect(projectIconRaw.length).toBeGreaterThan(10_000);
    expect(projectIconRaw).not.toBe(appIconRaw);
  });

  it('notifica o Windows após instalar para atualizar ícones e associações', () => {
    expect(installerScript).toContain("RegisterOpenWith('.jpsproj');");
    expect(installerScript).toContain(
      'SHChangeNotify(SHCNE_ASSOCCHANGED, SHCNF_IDLIST, 0, 0);'
    );
    expect(installerScript).toContain('ChangesAssociations=yes');
  });
});
