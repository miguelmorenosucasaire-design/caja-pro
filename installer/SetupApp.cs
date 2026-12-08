using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;

namespace CeproMicaelaCajaSetup
{
    internal static class Program
    {
        private const string AppId = "CEPRO_Micaela_Caja";
        private const string AppDisplayName = "CEPRO Micaela - Gestión de Caja 2.0";
        private const string AppPublisher = "CETPRO San Miguel - Micaela Bastidas Puyucama";
        private const string AppVersion = "2.0.0";
        private const string ExeName = "EduCaja_Pro.exe";
        private const string UninstallerName = "Desinstalar_CEPRO_Caja.exe";
        private const string ShortcutName = "CEPRO Micaela - Caja 2.0.lnk";
        private const string StartMenuFolderName = "CEPRO Micaela - Gestión de Caja";
        private const string PayloadResourceName = "CEPRO_CAJA_PAYLOAD.zip";

        [STAThread]
        private static int Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            bool silent = false;
            bool uninstallMode = false;
            string customDir = null;

            for (int i = 0; i < args.Length; i++)
            {
                string a = (args[i] ?? "").Trim();
                string al = a.ToLowerInvariant();
                if (al == "/s" || al == "--silent" || al == "-s")
                {
                    silent = true;
                }
                else if (al == "--uninstall" || al == "/uninstall" || al == "-u")
                {
                    uninstallMode = true;
                    if (i + 1 < args.Length && !args[i + 1].StartsWith("-"))
                    {
                        customDir = args[++i];
                    }
                }
                else if ((al.StartsWith("--dir=") || al.StartsWith("/dir=")) && a.Length > 6)
                {
                    customDir = a.Substring(a.IndexOf('=') + 1).Trim('"');
                }
            }

            if (uninstallMode)
            {
                string target = string.IsNullOrWhiteSpace(customDir)
                    ? Path.GetDirectoryName(Application.ExecutablePath)
                    : customDir;
                return RunUninstall(target, silent);
            }

            // Si se ejecuta directamente como Desinstalar_CEPRO_Caja.exe
            string currentExeName = Path.GetFileName(Application.ExecutablePath);
            if (string.Equals(currentExeName, UninstallerName, StringComparison.OrdinalIgnoreCase))
            {
                return RunUninstall(Path.GetDirectoryName(Application.ExecutablePath), silent);
            }

            if (silent)
            {
                string installDir = string.IsNullOrWhiteSpace(customDir)
                    ? GetDefaultInstallDir()
                    : customDir;
                try
                {
                    PerformInstall(installDir, true, true, true, false, null);
                    return 0;
                }
                catch (Exception ex)
                {
                    Console.Error.WriteLine("Error en instalacion silenciosa: " + ex.Message);
                    return 1;
                }
            }

            using (var form = new SetupForm(customDir))
            {
                Application.Run(form);
                return form.InstallSucceeded ? 0 : 0;
            }
        }

        internal static string GetDefaultInstallDir()
        {
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            return Path.Combine(localApp, "Programs", AppId);
        }

        internal static bool IsWindows10Or11()
        {
            return Environment.OSVersion.Version.Major >= 10;
        }

        internal static string GetWindowsVersionLabel()
        {
            var v = Environment.OSVersion.Version;
            if (v.Major >= 10 && v.Build >= 22000) return "Windows 11 (Build " + v.Build + ")";
            if (v.Major >= 10) return "Windows 10 (Build " + v.Build + ")";
            return "Windows " + v.Major + "." + v.Minor;
        }

        internal static void StopRunningApp(string installDir)
        {
            string normalizedDir = Path.GetFullPath(installDir).TrimEnd('\\') + "\\";
            foreach (var proc in Process.GetProcessesByName("EduCaja_Pro"))
            {
                try
                {
                    string procPath = proc.MainModule != null ? proc.MainModule.FileName : "";
                    if (string.IsNullOrEmpty(procPath) || procPath.StartsWith(normalizedDir, StringComparison.OrdinalIgnoreCase))
                    {
                        proc.Kill();
                        proc.WaitForExit(3000);
                    }
                }
                catch
                {
                    // Ignorar si no se tiene acceso al MainModule de otra sesión
                }
            }
        }

        internal static long PerformInstall(
            string installDir,
            bool includeOfficialData,
            bool createDesktopShortcut,
            bool createStartMenuAndUninstall,
            bool launchAfterInstall,
            Action<int, string> reportProgress)
        {
            if (string.IsNullOrWhiteSpace(installDir))
                throw new ArgumentException("Debe seleccionar una carpeta de instalación válida.");

            installDir = Path.GetFullPath(installDir.Trim());
            if (reportProgress != null) reportProgress(5, "Verificando procesos en ejecución...");
            StopRunningApp(installDir);

            if (reportProgress != null) reportProgress(12, "Preparando carpeta de destino...");
            Directory.CreateDirectory(installDir);

            // Verificar permisos reales de escritura (Windows 10/11 Program Files vs User Profile)
            string writeProbe = Path.Combine(installDir, ".write_test.tmp");
            try
            {
                File.WriteAllText(writeProbe, "ok");
                File.Delete(writeProbe);
            }
            catch (UnauthorizedAccessException)
            {
                throw new UnauthorizedAccessException(
                    "Windows bloqueó el permiso de escritura en '" + installDir + "'. " +
                    "Elija una carpeta de usuario (como AppData\\Local\\Programs\\CEPRO_Micaela_Caja o C:\\CEPRO_Micaela_Caja) o ejecute como Administrador."
                );
            }

            long totalBytes = 0;
            Assembly asm = Assembly.GetExecutingAssembly();
            using (Stream resStream = asm.GetManifestResourceStream(PayloadResourceName))
            {
                if (resStream == null)
                    throw new InvalidOperationException("No se encontró el paquete interno de la aplicación (" + PayloadResourceName + ").");

                using (var archive = new ZipArchive(resStream, ZipArchiveMode.Read))
                {
                    int totalEntries = archive.Entries.Count;
                    int processed = 0;

                    foreach (ZipArchiveEntry entry in archive.Entries)
                    {
                        processed++;
                        string relPath = entry.FullName.Replace('/', Path.DirectorySeparatorChar);
                        if (string.IsNullOrEmpty(relPath)) continue;

                        if (relPath.EndsWith(Path.DirectorySeparatorChar.ToString()))
                        {
                            Directory.CreateDirectory(Path.Combine(installDir, relPath));
                            continue;
                        }

                        // Filtrado opcional de base de datos / Excel oficial 2026
                        bool isDataFile =
                            relPath.StartsWith("caja_institucional.db", StringComparison.OrdinalIgnoreCase) ||
                            relPath.EndsWith(".xlsx", StringComparison.OrdinalIgnoreCase) ||
                            relPath.Equals("19-NOV-2026_INGRESO_RECURSOS_PROPIOS.json", StringComparison.OrdinalIgnoreCase);

                        string destPath = Path.Combine(installDir, relPath);
                        string destFolder = Path.GetDirectoryName(destPath);
                        if (!string.IsNullOrEmpty(destFolder)) Directory.CreateDirectory(destFolder);

                        if (isDataFile)
                        {
                            if (!includeOfficialData)
                                continue;

                            // Proteger siempre datos existentes del usuario en actualizaciones
                            if (File.Exists(destPath) && new FileInfo(destPath).Length > 0)
                            {
                                if (reportProgress != null)
                                    reportProgress(15 + (processed * 65 / Math.Max(1, totalEntries)), "Conservando registro existente: " + relPath);
                                continue;
                            }
                        }

                        using (Stream entryStream = entry.Open())
                        using (FileStream fs = new FileStream(destPath, FileMode.Create, FileAccess.Write, FileShare.None))
                        {
                            entryStream.CopyTo(fs);
                        }

                        totalBytes += entry.Length;

                        if (reportProgress != null && (processed % 3 == 0 || processed == totalEntries))
                        {
                            int pct = 15 + (processed * 65 / Math.Max(1, totalEntries));
                            reportProgress(pct, "Extrayendo: " + relPath);
                        }
                    }
                }
            }

            if (reportProgress != null) reportProgress(84, "Copiando desinstalador integrado...");
            string uninstallerPath = Path.Combine(installDir, UninstallerName);
            try
            {
                File.Copy(Application.ExecutablePath, uninstallerPath, true);
            }
            catch
            {
                // Si el instalador se ejecuta desde dentro de la misma carpeta, ignorar bloqueo propio
            }

            string exeTarget = Path.Combine(installDir, ExeName);
            string icoTarget = Path.Combine(installDir, "app.ico");
            if (!File.Exists(icoTarget)) icoTarget = exeTarget;

            if (createDesktopShortcut)
            {
                if (reportProgress != null) reportProgress(89, "Creando acceso directo en el Escritorio...");
                string desktopDir = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                CreateShortcut(
                    Path.Combine(desktopDir, ShortcutName),
                    exeTarget,
                    installDir,
                    icoTarget,
                    "Sistema Institucional de Caja Chica, Estudiantes y Boletas - CETPRO Micaela Bastidas"
                );
            }

            if (createStartMenuAndUninstall)
            {
                if (reportProgress != null) reportProgress(94, "Registrando en Menú Inicio y Aplicaciones de Windows...");
                string programsDir = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
                string startFolder = Path.Combine(programsDir, StartMenuFolderName);
                Directory.CreateDirectory(startFolder);

                CreateShortcut(
                    Path.Combine(startFolder, ShortcutName),
                    exeTarget,
                    installDir,
                    icoTarget,
                    "Abrir CEPRO Micaela - Gestión de Caja 2.0"
                );

                CreateShortcut(
                    Path.Combine(startFolder, "Desinstalar CEPRO Micaela Caja.lnk"),
                    uninstallerPath,
                    installDir,
                    icoTarget,
                    "Desinstalar CEPRO Micaela - Gestión de Caja 2.0",
                    "--uninstall \"" + installDir + "\""
                );

                RegisterInWindowsApps(installDir, icoTarget, uninstallerPath, totalBytes);
            }

            if (reportProgress != null) reportProgress(100, "Instalación completada con éxito.");

            if (launchAfterInstall && File.Exists(exeTarget))
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = exeTarget,
                    WorkingDirectory = installDir,
                    UseShellExecute = true
                });
            }

            return totalBytes;
        }

        internal static void CreateShortcut(string shortcutPath, string targetPath, string workingDir, string iconPath, string description, string arguments = "")
        {
            Type wshType = Type.GetTypeFromProgID("WScript.Shell");
            if (wshType == null) return;

            object shell = Activator.CreateInstance(wshType);
            object shortcut = wshType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { shortcutPath });
            Type scType = shortcut.GetType();
            scType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { targetPath });
            if (!string.IsNullOrEmpty(arguments))
            {
                scType.InvokeMember("Arguments", BindingFlags.SetProperty, null, shortcut, new object[] { arguments });
            }
            scType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { workingDir });
            scType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { iconPath });
            scType.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { description });
            scType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
        }

        internal static void RegisterInWindowsApps(string installDir, string iconPath, string uninstallerPath, long totalBytes)
        {
            string regPath = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\" + AppId;
            using (RegistryKey key = Registry.CurrentUser.CreateSubKey(regPath))
            {
                if (key == null) return;
                key.SetValue("DisplayName", AppDisplayName, RegistryValueKind.String);
                key.SetValue("DisplayVersion", AppVersion, RegistryValueKind.String);
                key.SetValue("Publisher", AppPublisher, RegistryValueKind.String);
                key.SetValue("DisplayIcon", iconPath, RegistryValueKind.String);
                key.SetValue("InstallLocation", installDir, RegistryValueKind.String);
                key.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd"), RegistryValueKind.String);
                key.SetValue("UninstallString", "\"" + uninstallerPath + "\" --uninstall \"" + installDir + "\"", RegistryValueKind.String);
                key.SetValue("QuietUninstallString", "\"" + uninstallerPath + "\" --uninstall \"" + installDir + "\" /S", RegistryValueKind.String);
                key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                key.SetValue("EstimatedSize", (int)Math.Max(1024, totalBytes / 1024), RegistryValueKind.DWord);
            }
        }

        internal static int RunUninstall(string installDir, bool silent)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(installDir))
                    installDir = GetDefaultInstallDir();
                installDir = Path.GetFullPath(installDir.Trim());

                bool keepUserData = true;
                if (!silent)
                {
                    var confirm = MessageBox.Show(
                        "¿Desea desinstalar " + AppDisplayName + " de la carpeta:\n" + installDir + "?",
                        "Desinstalar CEPRO Micaela Caja 2.0",
                        MessageBoxButtons.YesNo,
                        MessageBoxIcon.Question
                    );
                    if (confirm != DialogResult.Yes) return 0;

                    var dataPrompt = MessageBox.Show(
                        "¿Desea CONSERVAR su base de datos (caja_institucional.db), respaldos y archivos Excel en la carpeta para no perder sus registros?\n\n" +
                        "• Sí = Conservar base de datos, Excel y respaldos (Recomendado).\n" +
                        "• No = Eliminar absolutamente todo.",
                        "Proteger Base de Datos Contable",
                        MessageBoxButtons.YesNoCancel,
                        MessageBoxIcon.Warning
                    );
                    if (dataPrompt == DialogResult.Cancel) return 0;
                    keepUserData = (dataPrompt == DialogResult.Yes);
                }

                StopRunningApp(installDir);

                // Eliminar accesos directos
                string desktopShortcut = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), ShortcutName);
                if (File.Exists(desktopShortcut)) File.Delete(desktopShortcut);

                string startFolder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), StartMenuFolderName);
                if (Directory.Exists(startFolder)) Directory.Delete(startFolder, true);

                // Quitar del registro de Windows
                Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\" + AppId, false);

                // Eliminar archivos del programa
                string[] programFiles = new[] { ExeName, "app.ico", "README.md", "LEEME_ESTRUCTURA_ARCHIVOS.txt", "INICIAR_SISTEMA.bat" };
                foreach (var f in programFiles)
                {
                    string fp = Path.Combine(installDir, f);
                    if (File.Exists(fp)) File.Delete(fp);
                }

                string[] programDirs = new[] { "public", "templates", "demo" };
                foreach (var d in programDirs)
                {
                    string dp = Path.Combine(installDir, d);
                    if (Directory.Exists(dp)) Directory.Delete(dp, true);
                }

                if (!keepUserData)
                {
                    foreach (var file in Directory.GetFiles(installDir))
                    {
                        string fn = Path.GetFileName(file);
                        if (!string.Equals(fn, UninstallerName, StringComparison.OrdinalIgnoreCase))
                        {
                            try { File.Delete(file); } catch { }
                        }
                    }
                    foreach (var dir in Directory.GetDirectories(installDir))
                    {
                        try { Directory.Delete(dir, true); } catch { }
                    }
                }

                // Autolimpieza diferida del desinstalador si corresponde
                string currentExe = Application.ExecutablePath;
                if (currentExe.StartsWith(installDir, StringComparison.OrdinalIgnoreCase))
                {
                    string cmdArgs = keepUserData
                        ? "/c timeout /t 2 /nobreak >nul & del /f /q \"" + currentExe + "\""
                        : "/c timeout /t 2 /nobreak >nul & del /f /q \"" + currentExe + "\" & rmdir /s /q \"" + installDir + "\"";
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = "cmd.exe",
                        Arguments = cmdArgs,
                        WindowStyle = ProcessWindowStyle.Hidden,
                        CreateNoWindow = true,
                        UseShellExecute = false
                    });
                }

                if (!silent)
                {
                    MessageBox.Show(
                        AppDisplayName + " fue desinstalado correctamente." +
                        (keepUserData ? "\n\nSus datos contables y respaldos se conservaron en:\n" + installDir : ""),
                        "Desinstalación Completa",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Information
                    );
                }
                return 0;
            }
            catch (Exception ex)
            {
                if (!silent)
                {
                    MessageBox.Show("Error durante la desinstalación: " + ex.Message, "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                }
                return 1;
            }
        }
    }

    internal sealed class SetupForm : Form
    {
        private TextBox txtInstallDir;
        private Button btnBrowse;
        private CheckBox chkIncludeData;
        private CheckBox chkDesktopShortcut;
        private CheckBox chkStartMenu;
        private CheckBox chkLaunchAfter;
        private ProgressBar progressBar;
        private Label lblStatus;
        private Button btnInstall;
        private Button btnCancel;
        private bool isInstalling;
        public bool InstallSucceeded { get; private set; }

        private readonly Color EmeraldDark = Color.FromArgb(13, 68, 48);
        private readonly Color EmeraldPrimary = Color.FromArgb(14, 77, 55);
        private readonly Color EmeraldMint = Color.FromArgb(209, 250, 229);
        private readonly Color SlateBg = Color.FromArgb(248, 250, 252);
        private readonly Color SlateText = Color.FromArgb(15, 23, 42);
        private readonly Color MutedText = Color.FromArgb(71, 85, 105);

        public SetupForm(string initialDir)
        {
            Text = "Instalador Oficial — CEPRO Micaela | Gestión de Caja 2.0";
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            MinimizeBox = true;
            StartPosition = FormStartPosition.CenterScreen;
            ClientSize = new Size(650, 560);
            BackColor = SlateBg;
            Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);

            try
            {
                Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            }
            catch { }

            BuildUi(string.IsNullOrWhiteSpace(initialDir) ? Program.GetDefaultInstallDir() : initialDir);
        }

        private void BuildUi(string initialDir)
        {
            // HEADER VERDE BOSQUE INSTITUCIONAL
            var headerPanel = new Panel
            {
                Dock = DockStyle.Top,
                Height = 112,
                BackColor = EmeraldDark,
                Padding = new Padding(24, 18, 24, 16)
            };

            var lblPill = new Label
            {
                Text = "COMPATIBLE CON WINDOWS 10 Y WINDOWS 11 (64 BITS) · 100% OFFLINE",
                AutoSize = true,
                Location = new Point(24, 16),
                ForeColor = EmeraldMint,
                Font = new Font("Segoe UI Semibold", 7.8f, FontStyle.Bold)
            };

            var lblTitle = new Label
            {
                Text = "CEPRO_MICAELA | Gestión de Caja 2.0",
                AutoSize = true,
                Location = new Point(22, 38),
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 16f, FontStyle.Bold)
            };

            var lblSub = new Label
            {
                Text = "CETPRO San Miguel \"Micaela Bastidas Puyucama\" · Asistente de Instalación",
                AutoSize = true,
                Location = new Point(24, 73),
                ForeColor = Color.FromArgb(203, 213, 225),
                Font = new Font("Segoe UI", 9f, FontStyle.Regular)
            };

            headerPanel.Controls.Add(lblPill);
            headerPanel.Controls.Add(lblTitle);
            headerPanel.Controls.Add(lblSub);
            Controls.Add(headerPanel);

            // CUERPO PRINCIPAL
            var body = new Panel
            {
                Location = new Point(24, 128),
                Size = new Size(602, 344),
                BackColor = Color.White
            };
            body.Paint += (s, e) =>
            {
                using (var pen = new Pen(Color.FromArgb(226, 232, 240), 1))
                {
                    e.Graphics.DrawRectangle(pen, 0, 0, body.Width - 1, body.Height - 1);
                }
            };

            var lblEnv = new Label
            {
                Text = "Equipo detectado: " + Program.GetWindowsVersionLabel() + " · Instalación autónoma (no requiere Node.js)",
                Location = new Point(18, 16),
                Size = new Size(566, 20),
                ForeColor = EmeraldPrimary,
                Font = new Font("Segoe UI Semibold", 8.8f, FontStyle.Bold)
            };
            body.Controls.Add(lblEnv);

            var lblDirTitle = new Label
            {
                Text = "1. Carpeta de instalación en este equipo:",
                Location = new Point(18, 48),
                Size = new Size(566, 20),
                ForeColor = SlateText,
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold)
            };
            body.Controls.Add(lblDirTitle);

            txtInstallDir = new TextBox
            {
                Location = new Point(18, 72),
                Size = new Size(462, 26),
                Text = initialDir,
                Font = new Font("Segoe UI", 9.2f),
                BorderStyle = BorderStyle.FixedSingle
            };
            body.Controls.Add(txtInstallDir);

            btnBrowse = new Button
            {
                Text = "Examinar...",
                Location = new Point(488, 70),
                Size = new Size(96, 28),
                FlatStyle = FlatStyle.Flat,
                BackColor = Color.FromArgb(241, 245, 249),
                ForeColor = SlateText,
                Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnBrowse.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            btnBrowse.Click += (s, e) =>
            {
                using (var dlg = new FolderBrowserDialog())
                {
                    dlg.Description = "Seleccione la carpeta donde instalar CEPRO Micaela - Gestión de Caja 2.0";
                    dlg.SelectedPath = txtInstallDir.Text;
                    if (dlg.ShowDialog() == DialogResult.OK && !string.IsNullOrWhiteSpace(dlg.SelectedPath))
                    {
                        string chosen = dlg.SelectedPath;
                        if (!chosen.EndsWith("CEPRO_Micaela_Caja", StringComparison.OrdinalIgnoreCase))
                        {
                            chosen = Path.Combine(chosen, "CEPRO_Micaela_Caja");
                        }
                        txtInstallDir.Text = chosen;
                    }
                }
            };
            body.Controls.Add(btnBrowse);

            var lblSafeNote = new Label
            {
                Text = "Nota: Si la carpeta ya contiene una base de datos SQLite, se actualizará el programa conservando sus datos.",
                Location = new Point(18, 102),
                Size = new Size(566, 18),
                ForeColor = MutedText,
                Font = new Font("Segoe UI", 8.2f, FontStyle.Italic)
            };
            body.Controls.Add(lblSafeNote);

            var lblOpts = new Label
            {
                Text = "2. Componentes y accesos a instalar:",
                Location = new Point(18, 132),
                Size = new Size(566, 20),
                ForeColor = SlateText,
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold)
            };
            body.Controls.Add(lblOpts);

            chkIncludeData = new CheckBox
            {
                Text = "Incluir Base de Datos y Excel Oficial 2026 (252 recibos · 247 alumnos · S/. 32,770.00)",
                Location = new Point(22, 158),
                Size = new Size(560, 22),
                Checked = true,
                ForeColor = SlateText,
                Font = new Font("Segoe UI", 9f)
            };

            chkDesktopShortcut = new CheckBox
            {
                Text = "Crear acceso directo en el Escritorio (\"CEPRO Micaela - Caja 2.0\")",
                Location = new Point(22, 186),
                Size = new Size(560, 22),
                Checked = true,
                ForeColor = SlateText,
                Font = new Font("Segoe UI", 9f)
            };

            chkStartMenu = new CheckBox
            {
                Text = "Agregar al Menú Inicio y a Aplicaciones instaladas de Windows 10 / 11",
                Location = new Point(22, 214),
                Size = new Size(560, 22),
                Checked = true,
                ForeColor = SlateText,
                Font = new Font("Segoe UI", 9f)
            };

            chkLaunchAfter = new CheckBox
            {
                Text = "Abrir el sistema automáticamente al finalizar la instalación",
                Location = new Point(22, 242),
                Size = new Size(560, 22),
                Checked = true,
                ForeColor = SlateText,
                Font = new Font("Segoe UI", 9f)
            };

            body.Controls.Add(chkIncludeData);
            body.Controls.Add(chkDesktopShortcut);
            body.Controls.Add(chkStartMenu);
            body.Controls.Add(chkLaunchAfter);

            progressBar = new ProgressBar
            {
                Location = new Point(18, 282),
                Size = new Size(566, 20),
                Minimum = 0,
                Maximum = 100,
                Value = 0,
                Style = ProgressBarStyle.Continuous
            };
            body.Controls.Add(progressBar);

            lblStatus = new Label
            {
                Text = "Listo para instalar en este equipo.",
                Location = new Point(18, 308),
                Size = new Size(566, 22),
                ForeColor = MutedText,
                Font = new Font("Segoe UI", 8.8f)
            };
            body.Controls.Add(lblStatus);

            Controls.Add(body);

            // BOTONERA INFERIOR
            btnCancel = new Button
            {
                Text = "Cancelar",
                Location = new Point(24, 492),
                Size = new Size(120, 40),
                FlatStyle = FlatStyle.Flat,
                BackColor = Color.White,
                ForeColor = MutedText,
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnCancel.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            btnCancel.Click += (s, e) =>
            {
                if (!isInstalling) Close();
            };
            Controls.Add(btnCancel);

            btnInstall = new Button
            {
                Text = "Instalar en Windows 10 / 11",
                Location = new Point(386, 492),
                Size = new Size(240, 40),
                FlatStyle = FlatStyle.Flat,
                BackColor = EmeraldPrimary,
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnInstall.FlatAppearance.BorderSize = 0;
            btnInstall.Click += OnInstallClick;
            Controls.Add(btnInstall);
        }

        private async void OnInstallClick(object sender, EventArgs e)
        {
            if (InstallSucceeded)
            {
                Close();
                return;
            }
            if (isInstalling) return;

            string dir = txtInstallDir.Text.Trim();
            bool incData = chkIncludeData.Checked;
            bool desktop = chkDesktopShortcut.Checked;
            bool startMenu = chkStartMenu.Checked;
            bool launch = chkLaunchAfter.Checked;

            isInstalling = true;
            btnInstall.Enabled = false;
            btnBrowse.Enabled = false;
            txtInstallDir.Enabled = false;
            chkIncludeData.Enabled = false;
            chkDesktopShortcut.Enabled = false;
            chkStartMenu.Enabled = false;
            chkLaunchAfter.Enabled = false;
            btnCancel.Enabled = false;

            try
            {
                await Task.Run(() =>
                {
                    Program.PerformInstall(
                        dir,
                        incData,
                        desktop,
                        startMenu,
                        launch,
                        (pct, msg) =>
                        {
                            if (IsHandleCreated && !IsDisposed)
                            {
                                BeginInvoke((Action)(() =>
                                {
                                    progressBar.Value = Math.Max(0, Math.Min(100, pct));
                                    lblStatus.Text = msg;
                                }));
                            }
                        }
                    );
                });

                InstallSucceeded = true;
                progressBar.Value = 100;
                lblStatus.ForeColor = EmeraldPrimary;
                lblStatus.Font = new Font("Segoe UI Semibold", 9f, FontStyle.Bold);
                lblStatus.Text = "✔ ¡Instalación completada en " + dir + "!";
                btnInstall.Text = "Finalizar";
                btnInstall.Enabled = true;

                MessageBox.Show(
                    "¡CEPRO_MICAELA | Gestión de Caja 2.0 se instaló correctamente!\n\n" +
                    "• Carpeta: " + dir + "\n" +
                    (desktop ? "• Acceso directo creado en su Escritorio.\n" : "") +
                    (startMenu ? "• Disponible en el Menú Inicio y en Configuración > Aplicaciones de Windows.\n" : ""),
                    "Instalación Exitosa",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Information
                );

                Close();
            }
            catch (Exception ex)
            {
                isInstalling = false;
                btnInstall.Enabled = true;
                btnBrowse.Enabled = true;
                txtInstallDir.Enabled = true;
                chkIncludeData.Enabled = true;
                chkDesktopShortcut.Enabled = true;
                chkStartMenu.Enabled = true;
                chkLaunchAfter.Enabled = true;
                btnCancel.Enabled = true;
                lblStatus.ForeColor = Color.FromArgb(185, 28, 28);
                lblStatus.Text = "Error: " + ex.Message;

                MessageBox.Show(
                    "No se pudo completar la instalación:\n\n" + ex.Message,
                    "Error de Instalación",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }
    }
}
