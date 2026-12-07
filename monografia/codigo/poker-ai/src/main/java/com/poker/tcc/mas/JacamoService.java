package com.poker.tcc.mas;

import jacamo.infra.JaCaMoLauncher;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.boot.context.event.ApplicationReadyEvent;

import java.util.concurrent.atomic.AtomicBoolean;

@Service
public class JacamoService {

    private final AtomicBoolean started = new AtomicBoolean(false);

    @EventListener(ApplicationReadyEvent.class)
    public void startMasAsync() {
        if (!started.compareAndSet(false, true)) {
            return;
        }

        Thread starter = new Thread(this::startMas, "jacamo-starter");
        starter.setDaemon(true);
        starter.start();
    }

    private void startMas() {

        try {

            System.setProperty("java.awt.headless", "true");
            configureJasonLogging();

            String[] args = { resolveJacamoFilePath() };

            JaCaMoLauncher.main(args);

        } catch (Exception e) {
            e.printStackTrace();
        }

    }

    private void configureJasonLogging() throws Exception {
        var filePath = java.nio.file.Paths.get("logging.properties").toAbsolutePath();
        if (java.nio.file.Files.exists(filePath)) {
            System.setProperty("java.util.logging.config.file", filePath.toString());
            try (var input = java.nio.file.Files.newInputStream(filePath)) {
                java.util.logging.LogManager.getLogManager().readConfiguration(input);
            }
            return;
        }

        var resource = getClass().getClassLoader().getResource("logging.properties");
        if (resource == null) {
            return;
        }

        try (var input = resource.openStream()) {
            java.util.logging.LogManager.getLogManager().readConfiguration(input);
        }
    }

    private String resolveJacamoFilePath() {
        var resource = getClass().getClassLoader().getResource("poker-ai-tcc.jcm");
        if (resource != null && "file".equals(resource.getProtocol())) {
            try {
                return java.nio.file.Paths.get(resource.toURI()).toAbsolutePath().toString();
            } catch (Exception ignored) {
                // Fall back to repo-relative path below.
            }
        }
        return java.nio.file.Paths.get("src/main/resources/poker-ai-tcc.jcm")
                .toAbsolutePath()
                .toString();
    }

}
