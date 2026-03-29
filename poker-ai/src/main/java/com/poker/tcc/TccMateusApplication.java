package com.poker.tcc;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class TccMateusApplication {

	public static void main(String[] args) {
		configureJavaUtilLogging();
		SpringApplication.run(TccMateusApplication.class, args);
	}

	private static void configureJavaUtilLogging() {
		var filePath = java.nio.file.Paths.get("logging.properties").toAbsolutePath();
		if (java.nio.file.Files.exists(filePath)) {
			System.setProperty("java.util.logging.config.file", filePath.toString());
			try (var input = java.nio.file.Files.newInputStream(filePath)) {
				java.util.logging.LogManager.getLogManager().readConfiguration(input);
			} catch (Exception ignored) {
				// Keep default logging if custom config fails.
			}
			return;
		}

		var resource = TccMateusApplication.class.getClassLoader().getResource("logging.properties");
		if (resource == null || !"file".equals(resource.getProtocol())) {
			return;
		}
		try {
			System.setProperty("java.util.logging.config.file",
					java.nio.file.Paths.get(resource.toURI()).toString());
			try (var input = resource.openStream()) {
				java.util.logging.LogManager.getLogManager().readConfiguration(input);
			}
		} catch (Exception ignored) {
			// Keep default logging if custom config fails.
		}
	}

}
