package tn.devtec.stages.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(
    name = "candidature",
    uniqueConstraints = @UniqueConstraint(columnNames = {"email", "projet_id"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Candidature {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "nom_candidate", nullable = false)
    private String nomCandidate;

    @Column(nullable = false)
    private String prenom;

    @Column(nullable = false)
    private String email;

    private String telephone;

    private String adresse;

    @Column(name = "date_candidature", nullable = false)
    @Builder.Default
    private LocalDateTime dateCandidature = LocalDateTime.now();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private StatutCandidature statut = StatutCandidature.EN_ATTENTE;

    @Column(nullable = false)
    @Builder.Default
    private int score = 0;

    @Column(name = "rang_classement")
    private Integer rangClassement;

    @Column(name = "motif_decision", length = 300)
    private String motifDecision;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "projet_id", nullable = false)
    private ProjetStage projet;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "niveau_id", nullable = false)
    private NiveauEtudes niveauEtudes;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "candidature_competence",
        joinColumns = @JoinColumn(name = "candidature_id"),
        inverseJoinColumns = @JoinColumn(name = "competence_id")
    )
    @Builder.Default
    private Set<Competence> competences = new HashSet<>();

    @OneToOne(mappedBy = "candidature", fetch = FetchType.LAZY)
    private ConventionStage convention;
}