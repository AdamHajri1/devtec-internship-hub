package tn.devtec.stages.security;

import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import tn.devtec.stages.entity.Compte;
import tn.devtec.stages.repository.CompteRepository;

@Service
@RequiredArgsConstructor
public class UserDetailsServiceImpl implements UserDetailsService {

    private final CompteRepository compteRepository;

    @Override
    public UserDetails loadUserByUsername(String login) throws UsernameNotFoundException {
        Compte compte = compteRepository.findByLogin(login)
                .orElseThrow(() -> new UsernameNotFoundException("Compte introuvable : " + login));

        return User.builder()
                .username(compte.getLogin())
                .password(compte.getMdp())
                .roles(compte.getRole().name())
                .disabled(!compte.isActif())
                .build();
    }
}