package com.poker.tcc.api;

import com.poker.tcc.api.dto.PlayRequest;
import com.poker.tcc.api.dto.PlayResponse;
import com.poker.tcc.mas.MasRequestGateway;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/play")
public class PlayController {

    private final MasRequestGateway masRequestGateway;

    public PlayController(MasRequestGateway masRequestGateway) {
        this.masRequestGateway = masRequestGateway;
    }

    @PostMapping
    public ResponseEntity<PlayResponse> advise(@RequestBody PlayRequest request) {
        return ResponseEntity.ok(masRequestGateway.advise(request));
    }
}
