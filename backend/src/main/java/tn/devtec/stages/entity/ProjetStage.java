package tn.devtec.stages.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Entity
@Table(name = "projet_stage")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProjetStage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String titre;

    @Column(name = "date_debut", nullable = false)
    private LocalDate dateDebut;

    @Column(name = "date_fin", nullable = false)
    private LocalDate dateFin;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String objectifs;

    @Column(name = "date_limite_candidature")
    private LocalDate dateLimiteCandidature;

    @Column(name = "mois_recrutement", nullable = false)
    private Integer moisRecrutement;

    @Column(name = "annee_recrutement", nullable = false)
    private Integer anneeRecrutement;

    @Column(nullable = false)
    @Builder.Default
    private boolean publie = false;

    @Column(name = "cloture", nullable = false, columnDefinition = "BOOLEAN DEFAULT FALSE")
    @Builder.Default
    private boolean cloture = false;

    @Column(name = "nb_stagiaires_max", nullable = false, columnDefinition = "INT DEFAULT 1")
    @Builder.Default
    private int nbStagiairesMax = 1;

    @Column(name = "score_minimal", nullable = false, columnDefinition = "INT DEFAULT 50")
    @Builder.Default
    private int scoreMinimal = 50;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mentor_id", nullable = false)
    private Mentor mentor;

    @OneToMany(mappedBy = "projet", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<Tache> taches = new ArrayList<>();

    @OneToMany(mappedBy = "projet", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<CompetenceProjet> competences = new ArrayList<>();

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
        name = "projet_niveau",
        joinColumns = @JoinColumn(name = "projet_id"),
        inverseJoinColumns = @JoinColumn(name = "niveau_id")
    )
    @Builder.Default
    private Set<NiveauEtudes> niveauxRequis = new HashSet<>();
}