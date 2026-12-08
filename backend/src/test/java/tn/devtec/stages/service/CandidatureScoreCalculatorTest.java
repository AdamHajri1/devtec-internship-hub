package tn.devtec.stages.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tn.devtec.stages.entity.Competence;
import tn.devtec.stages.entity.CompetenceProjet;
import tn.devtec.stages.entity.ProjetStage;
import tn.devtec.stages.repository.CandidatureRepository;
import tn.devtec.stages.repository.CompetenceRepository;
import tn.devtec.stages.repository.ConventionStageRepository;
import tn.devtec.stages.repository.NiveauEtudesRepository;
import tn.devtec.stages.repository.ProjetStageRepository;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;

@ExtendWith(MockitoExtension.class)
class CandidatureScoreCalculatorTest {

    @Mock private CandidatureRepository candidatureRepository;
    @Mock private ProjetStageRepository projetStageRepository;
    @Mock private NiveauEtudesRepository niveauEtudesRepository;
    @Mock private CompetenceRepository competenceRepository;
    @Mock private ConventionStageRepository conventionStageRepository;
    @Mock private SelectionAutomatiqueService selectionAutomatiqueService;
    @Mock private EmailService emailService;

    @InjectMocks
    private CandidatureService candidatureService;

    private Competence javaComp;
    private Competence springComp;
    private Competence reactComp;
    private Competence pythonComp;
    private ProjetStage projet;

    @BeforeEach
    void setUp() {
        javaComp = Competence.builder().id(1L).libelle("Java").build();
        springComp = Competence.builder().id(2L).libelle("Spring Boot").build();
        reactComp = Competence.builder().id(3L).libelle("React").build();
        pythonComp = Competence.builder().id(4L).libelle("Python").build();

        // Poids total du projet = 5 + 3 + 2 = 10
        projet = ProjetStage.builder().id(1L).titre("Plateforme Stages").build();
        projet.setCompetences(List.of(
                CompetenceProjet.builder().projet(projet).competence(javaComp).poids(5).build(),
                CompetenceProjet.builder().projet(projet).competence(springComp).poids(3).build(),
                CompetenceProjet.builder().projet(projet).competence(reactComp).poids(2).build()
        ));
    }

    @Test
    void shouldReturn100WhenAllRequiredCompetencesMatch() {
        int score = candidatureService.calculateWeightedScore(
                projet,
                Set.of(javaComp, springComp, reactComp)
        );
        assertEquals(100, score);
    }

    @Test
    void shouldCalculateExactWeightedPercentageForPartialMatch() {
        // Candidat maîtrise Java (5) + React (2) = 7 / 10 => 70%
        int score = candidatureService.calculateWeightedScore(
                projet,
                Set.of(javaComp, reactComp)
        );
        assertEquals(70, score);
    }

    @Test
    void shouldReturn0WhenNoCompetenceMatches() {
        // Candidat ne maîtrise que Python (non demandé par le projet) => 0%
        int score = candidatureService.calculateWeightedScore(
                projet,
                Set.of(pythonComp)
        );
        assertEquals(0, score);
    }

    @Test
    void shouldIgnoreExtraNonRequiredCompetences() {
        // Candidat maîtrise Java (5) + Python (hors projet) => 5 / 10 = 50%
        int score = candidatureService.calculateWeightedScore(
                projet,
                Set.of(javaComp, pythonComp)
        );
        assertEquals(50, score);
    }
}
