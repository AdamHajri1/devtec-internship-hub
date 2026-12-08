package tn.devtec.stages;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync
public class StagesApplication {

	public static void main(String[] args) {
		SpringApplication.run(StagesApplication.class, args);
	}

}
