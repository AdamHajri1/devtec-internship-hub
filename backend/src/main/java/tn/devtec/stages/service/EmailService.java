package tn.devtec.stages.service;

import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;
    private final QrCodeService qrCodeService;

    @Value("${spring.mail.username:}")
    private String mailUsername;

    @Value("${spring.mail.password:}")
    private String mailPassword;

    @Value("${app.mail.from-name:DevTec — Gestion des Stages}")
    private String fromName;

    public record TaskSnapshot(String libelle, String statut) {}

    public record EmailNotificationData(
            String candidateEmail,
            String candidatePrenom,
            String candidateNom,
            String candidateTelephone,
            String niveau,
            int score,
            Integer rang,
            String motifDecision,
            String projetTitre,
            String projetObjectifs,
            LocalDate dateDebut,
            LocalDate dateFin,
            LocalDate dateLimiteCandidature,
            int scoreMinimal,
            int nbStagiairesMax,
            String mentorNom,
            String mentorSpecialite,
            String mentorEmail,
            List<String> candidateCompetences,
            List<TaskSnapshot> taches
    ) {}

    /**
     * 1. Email de confirmation lors du dépôt d'une candidature sur /stages
     */
    @Async
    public void sendApplicationReceivedEmail(EmailNotificationData data) {
        if (!isMailConfigured()) {
            log.warn("SMTP non configuré (spring.mail.username/password vides) — email de confirmation ignoré pour {}", data.candidateEmail());
            return;
        }

        String subject = "DevTec — Confirmation de votre candidature : " + data.projetTitre();
        String html = buildApplicationReceivedHtml(data);
        sendHtmlEmail(data.candidateEmail(), subject, html, null);
    }

    /**
     * 2. Email d'acceptation avec détails complets, tâches et QR Code stylisé intégré (cid:qrcode)
     */
    @Async
    public void sendAcceptedEmail(EmailNotificationData data) {
        if (!isMailConfigured()) {
            log.warn("SMTP non configuré (spring.mail.username/password vides) — email d'acceptation ignoré pour {}", data.candidateEmail());
            return;
        }

        try {
            String qrPayload = buildQrPayload(data);
            byte[] qrBytes = qrCodeService.generateStyledQrCodePng(qrPayload, 320);

            String subject = "Félicitations ! Votre candidature chez DevTec a été acceptée — " + data.projetTitre();
            String html = buildAcceptedHtml(data);
            sendHtmlEmail(data.candidateEmail(), subject, html, qrBytes);
        } catch (Exception e) {
            log.error("Erreur lors de la préparation de l'email d'acceptation pour {} : {}", data.candidateEmail(), e.getMessage());
        }
    }

    /**
     * 3. Email de refus professionnel avec motif transparent (sans QR code)
     */
    @Async
    public void sendRejectedEmail(EmailNotificationData data) {
        if (!isMailConfigured()) {
            log.warn("SMTP non configuré (spring.mail.username/password vides) — email de refus ignoré pour {}", data.candidateEmail());
            return;
        }

        String subject = "DevTec — Réponse à votre candidature : " + data.projetTitre();
        String html = buildRejectedHtml(data);
        sendHtmlEmail(data.candidateEmail(), subject, html, null);
    }

    private boolean isMailConfigured() {
        return mailUsername != null && !mailUsername.isBlank()
                && mailPassword != null && !mailPassword.isBlank();
    }

    private void sendHtmlEmail(String to, String subject, String htmlBody, byte[] inlineQrPng) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(
                    message,
                    inlineQrPng != null,
                    StandardCharsets.UTF_8.name()
            );

            helper.setFrom(mailUsername, fromName);
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(htmlBody, true);

            if (inlineQrPng != null) {
                helper.addInline("qrcode", new ByteArrayResource(inlineQrPng), "image/png");
            }

            mailSender.send(message);
            log.info("Email envoyé avec succès à {} ({})", to, subject);
        } catch (Exception e) {
            log.error("Échec d'envoi de l'email à {} : {}", to, e.getMessage());
        }
    }

    private String buildQrPayload(EmailNotificationData d) {
        StringBuilder sb = new StringBuilder();
        sb.append("DEVTEC - PASS STAGIAIRE ACCEPTE\n");
        sb.append("Stagiaire: ").append(safe(d.candidatePrenom())).append(" ").append(safe(d.candidateNom())).append("\n");
        sb.append("Email: ").append(safe(d.candidateEmail())).append("\n");
        if (d.candidateTelephone() != null && !d.candidateTelephone().isBlank()) {
            sb.append("Tel: ").append(d.candidateTelephone()).append("\n");
        }
        sb.append("Niveau: ").append(safe(d.niveau())).append("\n");
        sb.append("Sujet: ").append(safe(d.projetTitre())).append("\n");
        sb.append("Periode: ").append(d.dateDebut()).append(" au ").append(d.dateFin()).append("\n");
        sb.append("Mentor: ").append(safe(d.mentorNom()));
        if (d.mentorSpecialite() != null && !d.mentorSpecialite().isBlank()) {
            sb.append(" (").append(d.mentorSpecialite()).append(")");
        }
        sb.append("\n");
        sb.append("Compatibilite: ").append(d.score()).append("%");
        if (d.rang() != null) {
            sb.append(" | Rang #").append(d.rang());
        }
        sb.append("\n");
        if (d.taches() != null && !d.taches().isEmpty()) {
            sb.append("Taches:\n");
            int limit = Math.min(d.taches().size(), 8);
            for (int i = 0; i < limit; i++) {
                sb.append("- ").append(d.taches().get(i).libelle()).append("\n");
            }
            if (d.taches().size() > limit) {
                sb.append("(+ ").append(d.taches().size() - limit).append(" autres taches)\n");
            }
        }
        return sb.toString().trim();
    }

    private String buildApplicationReceivedHtml(EmailNotificationData d) {
        String competencesHtml = (d.candidateCompetences() != null && !d.candidateCompetences().isEmpty())
                ? String.join(", ", d.candidateCompetences().stream().map(this::esc).toList())
                : "Aucune compétence cochée";

        String content = """
                <div style="display:inline-block;padding:6px 14px;border-radius:999px;background:#eff6ff;border:1px solid #bfdbfe;color:#1d4ed8;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:16px;">
                  Candidature enregistrée
                </div>
                <h1 style="margin:0 0 10px;font-size:22px;line-height:1.3;color:#0f172a;font-weight:800;">
                  Bonjour %s %s,
                </h1>
                <p style="margin:0 0 22px;font-size:15px;line-height:1.65;color:#475569;">
                  Nous avons bien reçu votre candidature pour le stage <strong style="color:#0f172a;">« %s »</strong> chez <strong>DevTec</strong>. Votre dossier est désormais en cours d'étude.
                </p>

                <table width="100%%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;margin-bottom:22px;">
                  <tr>
                    <td style="padding:18px 20px;">
                      <div style="font-size:12px;font-weight:700;color:#2563eb;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:12px;">
                        Récapitulatif de votre dossier
                      </div>
                      <table width="100%%" cellpadding="0" cellspacing="0" style="font-size:14px;color:#334155;">
                        <tr><td style="padding:6px 0;color:#64748b;width:42%%;">Sujet du stage</td><td style="padding:6px 0;font-weight:700;color:#0f172a;">%s</td></tr>
                        <tr><td style="padding:6px 0;color:#64748b;">Encadrant (Mentor)</td><td style="padding:6px 0;font-weight:600;">%s</td></tr>
                        <tr><td style="padding:6px 0;color:#64748b;">Période du stage</td><td style="padding:6px 0;font-weight:600;">Du %s au %s</td></tr>
                        <tr><td style="padding:6px 0;color:#64748b;">Date limite de clôture</td><td style="padding:6px 0;font-weight:600;">%s</td></tr>
                        <tr><td style="padding:6px 0;color:#64748b;">Niveau déclaré</td><td style="padding:6px 0;font-weight:600;">%s</td></tr>
                        <tr><td style="padding:6px 0;color:#64748b;">Score de compatibilité</td><td style="padding:6px 0;font-weight:700;color:#2563eb;">%d%% (minimum requis : %d%%)</td></tr>
                        <tr><td style="padding:6px 0;color:#64748b;">Compétences déclarées</td><td style="padding:6px 0;">%s</td></tr>
                      </table>
                    </td>
                  </tr>
                </table>

                <div style="padding:14px 18px;border-radius:12px;background:#f0f9ff;border-left:4px solid #0284c7;font-size:14px;line-height:1.6;color:#0c4a6e;">
                  <strong>Prochaine étape :</strong> La sélection finale sera lancée automatiquement à la clôture des candidatures (à partir du <strong>%s</strong>). Vous recevrez immédiatement un email vous informant de la décision.
                </div>
                """.formatted(
                esc(d.candidatePrenom()), esc(d.candidateNom()),
                esc(d.projetTitre()),
                esc(d.projetTitre()),
                esc(d.mentorNom()),
                esc(String.valueOf(d.dateDebut())), esc(String.valueOf(d.dateFin())),
                esc(String.valueOf(d.dateLimiteCandidature())),
                esc(d.niveau()),
                d.score(), d.scoreMinimal(),
                competencesHtml,
                esc(String.valueOf(d.dateLimiteCandidature()))
        );

        return wrapInLayout("linear-gradient(135deg, #0b1437 0%, #1d4ed8 100%)", "Confirmation de Candidature", content);
    }

    private String buildAcceptedHtml(EmailNotificationData d) {
        StringBuilder tasksHtml = new StringBuilder();
        if (d.taches() != null && !d.taches().isEmpty()) {
            int idx = 1;
            for (TaskSnapshot t : d.taches()) {
                tasksHtml.append("""
                        <tr>
                          <td style="padding:9px 12px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;">
                            <span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:999px;background:#dcfce7;color:#15803d;font-size:12px;font-weight:700;margin-right:10px;">%d</span>
                            %s
                          </td>
                        </tr>
                        """.formatted(idx++, esc(t.libelle())));
            }
        } else {
            tasksHtml.append("""
                    <tr>
                      <td style="padding:12px;font-size:14px;color:#64748b;">
                        Le plan détaillé des tâches vous sera présenté par votre mentor dès votre intégration.
                      </td>
                    </tr>
                    """);
        }

        String rangText = d.rang() != null ? "Rang #" + d.rang() + " • " : "";
        String mentorSpec = (d.mentorSpecialite() != null && !d.mentorSpecialite().isBlank())
                ? " (" + esc(d.mentorSpecialite()) + ")"
                : "";
        String mentorEmailRow = (d.mentorEmail() != null && !d.mentorEmail().isBlank())
                ? "<tr><td style=\"padding:6px 0;color:#64748b;\">Contact Mentor</td><td style=\"padding:6px 0;font-weight:600;color:#2563eb;\">" + esc(d.mentorEmail()) + "</td></tr>"
                : "";

        String content = """
                <div style="display:inline-block;padding:6px 14px;border-radius:999px;background:#dcfce7;border:1px solid #86efac;color:#15803d;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:16px;">
                  ✓ Candidature Acceptée
                </div>
                <h1 style="margin:0 0 10px;font-size:23px;line-height:1.3;color:#0f172a;font-weight:800;">
                  Félicitations %s %s !
                </h1>
                <p style="margin:0 0 22px;font-size:15px;line-height:1.65;color:#475569;">
                  Nous avons le plaisir de vous informer que vous avez été <strong style="color:#059669;">retenu(e)</strong> pour effectuer votre stage au sein de <strong>DevTec</strong> sur le sujet <strong style="color:#0f172a;">« %s »</strong>.
                </p>

                <!-- Bloc Informations Clés -->
                <table width="100%%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;margin-bottom:20px;">
                  <tr>
                    <td style="padding:18px 20px;">
                      <div style="font-size:12px;font-weight:700;color:#059669;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:12px;">
                        Informations essentielles du stage
                      </div>
                      <table width="100%%" cellpadding="0" cellspacing="0" style="font-size:14px;color:#334155;">
                        <tr><td style="padding:6px 0;color:#64748b;width:38%%;">Sujet retenu</td><td style="padding:6px 0;font-weight:700;color:#0f172a;">%s</td></tr>
                        <tr><td style="padding:6px 0;color:#64748b;">Période du stage</td><td style="padding:6px 0;font-weight:700;color:#0f172a;">Du %s au %s</td></tr>
                        <tr><td style="padding:6px 0;color:#64748b;">Encadrant (Mentor)</td><td style="padding:6px 0;font-weight:600;">%s%s</td></tr>
                        %s
                        <tr><td style="padding:6px 0;color:#64748b;">Sélection</td><td style="padding:6px 0;font-weight:700;color:#059669;">%sScore de compatibilité : %d%%</td></tr>
                        <tr><td style="padding:6px 0;color:#64748b;vertical-align:top;">Objectifs</td><td style="padding:6px 0;line-height:1.55;">%s</td></tr>
                      </table>
                    </td>
                  </tr>
                </table>

                <!-- Bloc Tâches du Projet -->
                <table width="100%%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;margin-bottom:22px;overflow:hidden;">
                  <tr>
                    <td style="padding:13px 18px;background:#f1f5f9;font-size:12px;font-weight:700;color:#0f172a;text-transform:uppercase;letter-spacing:0.05em;">
                      Plan des tâches prévues
                    </td>
                  </tr>
                  %s
                </table>

                <!-- Bloc QR Code Stylisé -->
                <table width="100%%" cellpadding="0" cellspacing="0" style="background:linear-gradient(135deg, #f0fdf4 0%%, #eff6ff 100%%);border:1.5px solid #bbf7d0;border-radius:16px;margin-bottom:22px;">
                  <tr>
                    <td align="center" style="padding:22px 20px;">
                      <div style="font-size:13px;font-weight:800;color:#0b1437;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:6px;">
                        Votre Pass Stagiaire — Code QR
                      </div>
                      <p style="margin:0 0 16px;font-size:13px;color:#475569;line-height:1.5;">
                        Scannez ou présentez ce code QR lors de votre accueil chez DevTec : il regroupe votre fiche stagiaire, votre sujet, votre mentor, la période et vos tâches.
                      </p>
                      <img src="cid:qrcode" alt="Code QR Pass Stagiaire DevTec" width="210" height="210" style="display:block;border-radius:16px;box-shadow:0 8px 20px rgba(15,23,42,0.12);" />
                    </td>
                  </tr>
                </table>

                <div style="padding:14px 18px;border-radius:12px;background:#f8fafc;border-left:4px solid #059669;font-size:14px;line-height:1.6;color:#334155;">
                  <strong>Prochaine étape :</strong> La Direction RH de DevTec préparera votre <strong>convention de stage officielle</strong> et vous contactera prochainement pour finaliser votre intégration.
                </div>
                """.formatted(
                esc(d.candidatePrenom()), esc(d.candidateNom()),
                esc(d.projetTitre()),
                esc(d.projetTitre()),
                esc(String.valueOf(d.dateDebut())), esc(String.valueOf(d.dateFin())),
                esc(d.mentorNom()), mentorSpec,
                mentorEmailRow,
                esc(rangText), d.score(),
                esc(d.projetObjectifs()),
                tasksHtml.toString()
        );

        return wrapInLayout("linear-gradient(135deg, #0b1437 0%, #059669 100%)", "Admission Stage & PFE", content);
    }

    private String buildRejectedHtml(EmailNotificationData d) {
        String motif = (d.motifDecision() != null && !d.motifDecision().isBlank())
                ? d.motifDecision()
                : "Votre profil n'a pas pu être retenu au regard des critères et du nombre de places disponibles pour ce sujet.";
        String rangDisplay = d.rang() != null ? "#" + d.rang() : "—";

        String content = """
                <div style="display:inline-block;padding:6px 14px;border-radius:999px;background:#f1f5f9;border:1px solid #cbd5e1;color:#475569;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:16px;">
                  Suite à votre candidature
                </div>
                <h1 style="margin:0 0 10px;font-size:22px;line-height:1.3;color:#0f172a;font-weight:800;">
                  Bonjour %s %s,
                </h1>
                <p style="margin:0 0 18px;font-size:15px;line-height:1.65;color:#475569;">
                  Nous vous remercions sincèrement pour l'intérêt que vous avez porté à <strong>DevTec</strong> et pour le temps consacré à votre candidature au sujet <strong style="color:#0f172a;">« %s »</strong>.
                </p>
                <p style="margin:0 0 20px;font-size:15px;line-height:1.65;color:#475569;">
                  Après clôture des candidatures et évaluation automatique de l'ensemble des dossiers reçus, nous sommes au regret de vous informer que votre candidature n'a pas pu être retenue pour ce stage.
                </p>

                <!-- Motif transparent -->
                <table width="100%%" cellpadding="0" cellspacing="0" style="background:#fff1f2;border:1px solid #fecdd3;border-radius:14px;margin-bottom:20px;">
                  <tr>
                    <td style="padding:16px 20px;">
                      <div style="font-size:12px;font-weight:700;color:#be123c;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:6px;">
                        Motif de la décision
                      </div>
                      <div style="font-size:14px;line-height:1.6;color:#881337;font-weight:500;">
                        %s
                      </div>
                    </td>
                  </tr>
                </table>

                <!-- Récapitulatif de l'évaluation -->
                <table width="100%%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;margin-bottom:22px;">
                  <tr>
                    <td style="padding:16px 20px;">
                      <table width="100%%" cellpadding="0" cellspacing="0" style="font-size:14px;color:#334155;">
                        <tr><td style="padding:5px 0;color:#64748b;width:45%%;">Sujet concerné</td><td style="padding:5px 0;font-weight:700;color:#0f172a;">%s</td></tr>
                        <tr><td style="padding:5px 0;color:#64748b;">Score de compatibilité</td><td style="padding:5px 0;font-weight:700;">%d%% (seuil minimal : %d%%)</td></tr>
                        <tr><td style="padding:5px 0;color:#64748b;">Classement sur l'offre</td><td style="padding:5px 0;font-weight:600;">%s (capacité : %d place(s))</td></tr>
                      </table>
                    </td>
                  </tr>
                </table>

                <p style="margin:0;font-size:14px;line-height:1.65;color:#475569;">
                  Cette décision ne remet nullement en cause vos qualités. Nous vous encourageons vivement à consulter nos prochaines offres de stage et vous souhaitons pleine réussite dans votre parcours académique et professionnel.
                </p>
                """.formatted(
                esc(d.candidatePrenom()), esc(d.candidateNom()),
                esc(d.projetTitre()),
                esc(motif),
                esc(d.projetTitre()),
                d.score(), d.scoreMinimal(),
                esc(rangDisplay), d.nbStagiairesMax()
        );

        return wrapInLayout("linear-gradient(135deg, #0b1437 0%, #334155 100%)", "Réponse à votre Candidature", content);
    }

    private String wrapInLayout(String headerGradient, String headerSubtitle, String innerContentHtml) {
        return """
                <!DOCTYPE html>
                <html lang="fr">
                <head>
                  <meta charset="UTF-8" />
                  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                </head>
                <body style="margin:0;padding:0;background-color:#f1f5f9;font-family:'Segoe UI',Inter,Roboto,Helvetica,Arial,sans-serif;">
                  <table width="100%%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9;padding:32px 14px;">
                    <tr>
                      <td align="center">
                        <table width="100%%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 12px 32px rgba(15,23,42,0.08);">
                          <!-- Brand Header -->
                          <tr>
                            <td style="background:%s;padding:26px 32px;">
                              <table width="100%%" cellpadding="0" cellspacing="0">
                                <tr>
                                  <td>
                                    <div style="font-size:21px;font-weight:800;color:#ffffff;letter-spacing:-0.02em;">
                                      DevTec
                                    </div>
                                    <div style="font-size:13px;color:#cbd5e1;margin-top:3px;">
                                      Portail des Stages &amp; PFE &bull; %s
                                    </div>
                                  </td>
                                </tr>
                              </table>
                            </td>
                          </tr>
                          <!-- Main Content -->
                          <tr>
                            <td style="padding:30px 32px;">
                              %s
                            </td>
                          </tr>
                          <!-- Footer -->
                          <tr>
                            <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 32px;text-align:center;">
                              <p style="margin:0;font-size:12px;color:#64748b;line-height:1.5;">
                                Cet email a été envoyé automatiquement par la plateforme <strong>DevTec — Gestion des Stages</strong>.<br/>
                                Merci de ne pas répondre directement à ce message automatique.
                              </p>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(headerGradient, esc(headerSubtitle), innerContentHtml);
    }

    private String safe(String val) {
        return val != null ? val : "";
    }

    private String esc(String input) {
        if (input == null) return "";
        return input
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}
